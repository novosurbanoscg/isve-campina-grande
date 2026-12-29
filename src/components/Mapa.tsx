import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { X } from "lucide-react";
import { BuscaEscola } from "@/components/BuscaEscola";
import { Nota } from "@/components/Nota";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import lista from "@/data/escolas-lista.json";
import { caminho } from "@/lib/caminho";
import { FAIXAS, SEM_DADOS, faixaDe, nota, numero, type EscolaResumo } from "@/lib/escolas";

const escolas = lista as EscolaResumo[];
const CENTRO: L.LatLngTuple = [-7.232, -35.892];
// cor das ruas pelo número de sinistros registrados nelas
const RUAS = [
  { min: 0, cor: "#4b4658", largura: 1, nome: "nenhum" },
  { min: 1, cor: "#94503a", largura: 1.6, nome: "1 a 3" },
  { min: 4, cor: "#d0562f", largura: 2.2, nome: "4 a 15" },
  { min: 16, cor: "#ff8a5c", largura: 3.4, nome: "16 ou mais" },
];
type Via = { n: number; l: L.LatLngTuple[][] };

type Props = {
  /** Id da escola em destaque. Com ele, o mapa vira o recorte da página da escola. */
  destaque?: string;
};

export function Mapa({ destaque }: Props) {
  const div = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const fundo = useRef<L.TileLayer | null>(null);
  const anel = useRef<L.CircleMarker | null>(null);
  const [aberta, setAberta] = useState<EscolaResumo | null>(null);
  const [nomes, setNomes] = useState(false);
  const [erro, setErro] = useState(false);

  function mostrar(e: EscolaResumo, voar = true) {
    const m = mapa.current;
    if (!m) return;
    setAberta(e);
    anel.current?.remove();
    anel.current = L.circleMarker([e.lat, e.lng], { radius: 15, color: "#fff", weight: 3, fill: false, interactive: false }).addTo(m);
    const parado = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (voar) {
      const zoom = Math.max(m.getZoom(), 16);
      // o resumo cobre a parte de baixo do mapa: a escola fica um pouco acima do centro
      const centro = m.unproject(m.project([e.lat, e.lng], zoom).add([0, m.getSize().y / 5]), zoom);
      m.setView(centro, zoom, { animate: !parado });
    }
    if (!destaque) window.history.replaceState(null, "", `?escola=${e.id}`);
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
      zoom: 13,
      minZoom: 10,
      maxZoom: 19,
      zoomControl: false,
      // no recorte da página da escola, o dedo precisa rolar a página
      dragging: !(destaque && toque),
      scrollWheelZoom: !destaque,
      renderer: L.canvas({ tolerance: toque ? 10 : 4, padding: 0.3 }),
    });
    mapa.current = m;
    L.control.zoom({ zoomInTitle: "Aproximar", zoomOutTitle: "Afastar", position: "topright" }).addTo(m);
    L.control.scale({ imperial: false }).addTo(m);
    m.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution('ruas: © colaboradores do <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>');
    fundo.current = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 });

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
    for (const e of [...escolas].sort((a, b) => b.isve - a.isve)) {
      const eu = e.id === destaque;
      L.circleMarker([e.lat, e.lng], { radius: eu ? 11 : destaque ? 5 : 7, color: eu ? "#fff" : "#14121a", weight: eu ? 3 : 1.5, fillColor: faixaDe(e).cor, fillOpacity: 1, interactive: !destaque })
        .on("click", (ev) => { L.DomEvent.stop(ev); mostrar(e, false); })
        .bindTooltip(e.nome, { direction: "top", offset: [0, -6] })
        .addTo(pontos);
    }
    pontos.addTo(m);

    if (destaque) {
      const e = escolas.find((x) => x.id === destaque);
      if (e) {
        L.circle([e.lat, e.lng], { radius: 150, color: "#ffd426", weight: 2, dashArray: "6 6", fillColor: "#ffd426", fillOpacity: 0.1, interactive: false }).addTo(m);
        m.setView([e.lat, e.lng], 17, { animate: false });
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

  function alternaNomes(liga: boolean) {
    setNomes(liga);
    if (!mapa.current || !fundo.current) return;
    if (liga) fundo.current.addTo(mapa.current);
    else fundo.current.remove();
  }

  const chave = (
    <label className="flex min-h-11 items-center gap-3 font-bold">
      <Switch checked={nomes} onCheckedChange={alternaNomes} />
      Mostrar nomes das ruas
    </label>
  );
  const tela = (altura: string) => (
    <div className={`fundo-escuro relative isolate overflow-hidden rounded-2xl border-2 border-ink ${altura}`}>
      <div ref={div} role="region" aria-label={destaque ? "Mapa do entorno da escola" : "Mapa das escolas"} className="size-full" style={{ background: "#14121a" }} />
      {aberta && !destaque && (
        <div className="absolute inset-x-2 bottom-7 z-[1000] rounded-xl border-2 border-ink bg-white p-3 text-ink shadow-papel sm:right-auto sm:left-3 sm:w-96">
          <div className="flex items-start gap-3">
            <Nota escola={aberta} />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg">{aberta.nome}</h2>
              <p className="text-sm">{aberta.bairro ?? "Bairro não informado"}</p>
            </div>
            <Button variant="ghost" size="icon" onClick={fechar} aria-label="Fechar resumo" className="-mt-1 -mr-1"><X aria-hidden="true" /></Button>
          </div>
          <p className="mt-2 text-sm">
            {aberta.semDados ? "Não há rua mapeada a 150 m na base, então a nota não diz nada sobre esta escola." : `${faixaDe(aberta).nome}. ${numero(aberta.sinistros)} sinistros nas ruas do entorno. Prioridade ${nota(aberta.prioridade)}.`}
          </p>
          <Button asChild className="mt-3 w-full"><a href={caminho(`escolas/${aberta.id}/`)}>Ver a página da escola</a></Button>
        </div>
      )}
    </div>
  );
  const aviso = erro && <p role="alert" className="mt-2 font-bold">As ruas não carregaram. As escolas continuam no mapa; recarregue a página para tentar de novo.</p>;

  if (destaque)
    return (
      <div>
        {tela("h-80 sm:h-96")}
        {aviso}
        <div className="mt-2">{chave}</div>
      </div>
    );

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_1fr] lg:grid-rows-[auto_1fr]">
      <div className="relative z-10"><BuscaEscola rotulo="Encontre sua escola no mapa" aoEscolher={mostrar} /></div>
      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {tela("h-[62svh] min-h-96 lg:h-[calc(100svh-14rem)]")}
        {aviso}
      </div>
      <div className="space-y-4">
        {chave}
        <section aria-labelledby="legenda-escolas">
          <h2 id="legenda-escolas" className="text-lg">Cor da escola: nota do ISVE</h2>
          <ul className="mt-2 grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-2 lg:grid-cols-1">
            {[...FAIXAS.map((x) => ({ cor: x.cor, nome: `${x.intervalo}: ${x.nome.replace("Segurança ", "")}` })), { cor: SEM_DADOS.cor, nome: "Sem dados de ruas" }].map((x) => (
              <li key={x.nome} className="flex items-center gap-2"><span className="size-5 shrink-0 rounded-full border-2 border-ink" style={{ background: x.cor }} />{x.nome}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="legenda-ruas">
          <h2 id="legenda-ruas" className="text-lg">Cor da rua: sinistros, 2021 a 2025</h2>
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

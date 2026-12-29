// Gera os arquivos que o site usa a partir das bases publicadas em public/dados.
//
//   npm run dados
//
// Entrada: escolas_isve_final.geojson e vias_isve.gpkg
// Saída:   src/data/escolas.json (escolas, com as ruas que contam em cada nota)
//          src/data/escolas-lista.json (versão enxuta, que vai para o navegador)
//          public/dados/vias.json (ruas simplificadas para o mapa)
import { readFileSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import proj4 from "proj4";

const RAIO = 150; // metros
const UTM25S = "+proj=utm +zone=25 +south +ellps=GRS80 +units=m +no_defs";
const paraGraus = proj4(UTM25S, "WGS84");

// ---------- nomes legíveis
const TIPOS = {
  CM: "Creche municipal",
  EMEIF: "EMEIF, educação infantil e ensino fundamental",
  EMEF: "EMEF, ensino fundamental",
  CE: "Clínica-escola",
  CC: "Casa da criança",
};
// A base vem em maiúsculas e sem acento. Só os bairros são acentuados aqui:
// nome de pessoa não dá para adivinhar.
const BAIRROS = {
  "ACACIO FIGUEIREDO": "Acácio Figueiredo",
  "ALUIZIO CAMPOS": "Aluízio Campos",
  ARAXA: "Araxá",
  BODOCONGO: "Bodocongó",
  CATOLE: "Catolé",
  CENTENARIO: "Centenário",
  CUITES: "Cuités",
  "DISTRITO DE CATOLE": "Distrito de Catolé",
  "DISTRITO DE SAO JOSE DA MATA": "Distrito de São José da Mata",
  "ESTACAO VELHA": "Estação Velha",
  "JOSE PINHEIRO": "José Pinheiro",
  "NOVA BRASILIA": "Nova Brasília",
  "PRESIDENTE MEDICI": "Presidente Médici",
  "SAO JANUARIO": "São Januário",
  "SAO JOSE": "São José",
  SERROTAO: "Serrotão",
  "TRES IRMAS": "Três Irmãs",
  UNIVERSITARIO: "Universitário",
};
const ABREV = { DR: "Dr.", DRA: "Dra.", PROF: "Prof.", PROFA: "Profa.", VER: "Ver.", DEP: "Dep.", GOV: "Gov.", CAP: "Cap.", ADV: "Adv.", CEAI: "CEAI", CM: "CM", EMEF: "EMEF", EMEIF: "EMEIF" };
const MINUSCULAS = new Set(["DE", "DA", "DO", "DAS", "DOS", "E"]);
const legivel = (texto) =>
  texto.trim().split(/\s+/).map((p, i) => {
    if (ABREV[p]) return ABREV[p];
    if (i && MINUSCULAS.has(p)) return p.toLowerCase();
    return p.charAt(0) + p.slice(1).toLowerCase();
  }).join(" ");
const slug = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ---------- ruas: geometria do GeoPackage (cabeçalho GP + WKB)
function linhasDoGpkg(blob) {
  const b = Buffer.from(blob);
  const envelope = [0, 32, 48, 48, 64][(b[3] >> 1) & 7];
  let i = 8 + envelope;
  const linhas = [];
  const ler = () => {
    const le = b[i] === 1;
    const u32 = () => { const v = le ? b.readUInt32LE(i) : b.readUInt32BE(i); i += 4; return v; };
    const f64 = () => { const v = le ? b.readDoubleLE(i) : b.readDoubleBE(i); i += 8; return v; };
    i += 1;
    const tipo = u32();
    const dim = tipo >= 3000 ? 4 : tipo >= 1000 ? 3 : 2;
    const n = u32();
    if (tipo % 1000 === 2) {
      const pts = [];
      for (let k = 0; k < n; k++) { const p = [f64(), f64()]; for (let d = 2; d < dim; d++) f64(); pts.push(p); }
      linhas.push(pts);
    } else if (tipo % 1000 === 5) {
      for (let k = 0; k < n; k++) ler();
    } else throw new Error(`geometria inesperada: ${tipo}`);
  };
  ler();
  return linhas;
}
function distancia([px, py], linhas) {
  let menor = Infinity;
  for (const l of linhas) for (let k = 1; k < l.length; k++) {
    const [ax, ay] = l[k - 1], dx = l[k][0] - ax, dy = l[k][1] - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    menor = Math.min(menor, Math.hypot(px - ax - t * dx, py - ay - t * dy));
  }
  return menor;
}
// Douglas-Peucker, 1,5 m de tolerância: some no zoom do mapa e reduz o arquivo.
function simplifica(l, tol = 1.5) {
  if (l.length < 3) return l;
  let pior = 0, onde = 0;
  for (let k = 1; k < l.length - 1; k++) { const d = distancia(l[k], [[l[0], l.at(-1)]]); if (d > pior) { pior = d; onde = k; } }
  return pior <= tol ? [l[0], l.at(-1)] : [...simplifica(l.slice(0, onde + 1), tol).slice(0, -1), ...simplifica(l.slice(onde), tol)];
}

const db = new DatabaseSync("public/dados/vias_isve.gpkg", { readOnly: true });
const vias = db.prepare("select nome_canonico, name, rank, n_sinistros, geom from vias_isve").all().map((v) => ({
  nome: v.nome_canonico || v.name || "",
  rank: v.rank,
  sinistros: v.n_sinistros ?? 0,
  linhas: linhasDoGpkg(v.geom),
}));
db.close();

const base = JSON.parse(readFileSync("public/dados/escolas_isve_final.geojson", "utf8"));
const usados = new Map();
let divergentes = 0;
const escolas = base.features.map(({ properties: p, geometry }) => {
  const perto = vias.filter((v) => distancia(geometry.coordinates, v.linhas) <= RAIO);
  const soma = perto.reduce((s, v) => s + v.sinistros, 0);
  const ruasConferem = perto.length === p.vias_150m && soma === p.sinistros_150m;
  if (!ruasConferem) {
    divergentes++;
    if (divergentes <= 10) console.warn("difere da base:", p.UNIDADE, { vias: [perto.length, p.vias_150m], sinistros: [soma, p.sinistros_150m] });
  }
  const nome = legivel(p.UNIDADE);
  let s = slug(nome);
  usados.set(s, (usados.get(s) ?? 0) + 1);
  if (usados.get(s) > 1) s += `-${usados.get(s)}`;
  return {
    id: s,
    nome,
    tipo: p.TIPOLOGIA,
    tipoNome: TIPOS[p.TIPOLOGIA] ?? p.TIPOLOGIA,
    bairro: p.BAIRRO ? (BAIRROS[p.BAIRRO] ?? legivel(p.BAIRRO)) : null,
    endereco: legivel(p["ENDEREÇO"]).replace(/ S\/n$/i, ", s/n"),
    lat: +p.LAT.toFixed(6),
    lng: +p.LON.toFixed(6),
    alunos: p.alunos || null,
    isve: p.isve_0_100,
    prioridade: p.prioridade_0_100,
    sinistros: p.sinistros_150m,
    vias: p.vias_150m,
    metrosDeVia: Math.round(p.len_vias_m),
    // parcelas da nota, de 0 a 1, como estão na base
    parcelas: { sinistros: p.sin_n, hierarquia: p.hier_norm, rede: p.len_n, alunos: p.alunos_n },
    // sem rua mapeada no raio, a conta dá 100 por falta de dado, não por segurança
    semDados: p.vias_150m === 0,
    // falso quando a soma das ruas não bate com o total publicado na base
    ruasConferem,
    ruas: perto.filter((v) => v.sinistros > 0).sort((a, b) => b.sinistros - a.sinistros).map((v) => ({ nome: v.nome ? legivel(v.nome) : "Rua sem nome na base", sinistros: v.sinistros })),
  };
}).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

writeFileSync("src/data/escolas.json", JSON.stringify(escolas, null, 1) + "\n");
const lista = escolas.map(({ id, nome, tipo, bairro, lat, lng, isve, prioridade, sinistros, semDados }) => ({ id, nome, tipo, bairro, lat, lng, isve, prioridade, sinistros, semDados }));
writeFileSync("src/data/escolas-lista.json", JSON.stringify(lista) + "\n");
const g = (l) => simplifica(l).map((c) => { const [x, y] = paraGraus.forward(c); return [+y.toFixed(5), +x.toFixed(5)]; });
const saida = vias.map((v) => ({ n: v.sinistros, l: v.linhas.map(g) }));
writeFileSync("public/dados/vias.json", JSON.stringify(saida));
console.log(`${escolas.length} escolas, ${vias.length} vias, ${divergentes} escolas com contagem diferente da base`);

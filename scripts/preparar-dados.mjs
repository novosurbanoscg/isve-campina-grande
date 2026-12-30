// Traz uma edição do ISVE do repositório de dados e gera os arquivos que o site usa.
//
//   npm run dados                              a edição mais nova, da main do GitHub
//   npm run dados -- 2021-2025                 uma edição específica
//   npm run dados -- --pasta ../dados          de um clone no computador, sem internet
//
// As notas vêm prontas de lá. Aqui elas só são conferidas; se algo não bater, nada é gravado.
//
// Saída: src/data/edicao.json          edição, versão, período e totais
//        src/data/escolas.json         escolas, com as ruas que contam em cada nota
//        src/data/escolas-lista.json   versão enxuta, que vai para o navegador
//        public/dados/vias.json        ruas simplificadas para o mapa
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

const REPO = "novosurbanoscg/dados";
const ISVE = "datasets/isve-campina-grande-pb";
const ESCOLAS = "datasets/escolas-municipais-campina-grande-pb/data/escolas-municipais-campina-grande.csv";

const { values: opcoes, positionals } = parseArgs({ allowPositionals: true, options: { pasta: { type: "string" } } });

// ---------- leitura
async function baixar(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  return r.text();
}
let ler;
if (opcoes.pasta) ler = async (f) => readFileSync(join(opcoes.pasta, f), "utf8");
else {
  // todos os arquivos saem do mesmo commit, mesmo que a main mude no meio do caminho
  const { sha } = JSON.parse(await baixar(`https://api.github.com/repos/${REPO}/commits/main`));
  ler = (f) => baixar(`https://raw.githubusercontent.com/${REPO}/${sha}/${f}`);
  console.log(`${REPO}, commit ${sha.slice(0, 7)}`);
}
function tabela(texto) {
  const linhas = [[""]];
  let aspas = false;
  const t = texto.replace(/^\uFEFF/, "").replaceAll("\r\n", "\n").trimEnd();
  for (let i = 0; i < t.length; i++) {
    const c = t[i], l = linhas.at(-1);
    if (c === '"') { if (aspas && t[i + 1] === '"') { l[l.length - 1] += c; i++; } else aspas = !aspas; }
    else if (c === "," && !aspas) l.push("");
    else if (c === "\n" && !aspas) linhas.push([""]);
    else l[l.length - 1] += c;
  }
  const [cabecalho, ...resto] = linhas;
  return resto.map((l) => Object.fromEntries(cabecalho.map((k, i) => [k, l[i] ?? ""])));
}
const num = (v) => (v === "" ? null : Number(v));

const edicoes = Object.keys(JSON.parse(await ler(`${ISVE}/edicoes.json`)));
const nomeEdicao = positionals[0] ?? edicoes.sort().at(-1);
if (!edicoes.includes(nomeEdicao)) throw new Error(`Edição ${nomeEdicao} não existe. Há: ${edicoes.join(", ")}`);
const pasta = `${ISVE}/data/edicoes/${nomeEdicao}`;
const CSVS = ["isve_escolas.csv", "escolas_ruas.csv", "sinistros_por_rua.csv"];
const [oficial, csvEscolas, viasCsv, viasGeo, viasCorrigidas, ...csvs] = await Promise.all([
  ler(`${pasta}/edicao.json`).then(JSON.parse),
  ler(ESCOLAS),
  ler(`${ISVE}/data/auxiliares/vias.csv`).then(tabela),
  ler(`${ISVE}/data/raw/vias.geojson`).then(JSON.parse),
  ler(`${ISVE}/data/auxiliares/vias_corrigidas.geojson`).then(JSON.parse),
  ...CSVS.map((f) => ler(`${pasta}/${f}`)),
]);
const [notas, ruasDasEscolas, sinistrosPorRua] = csvs.map(tabela);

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
  NAÇOES: "Nações",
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

// ---------- escolas
const erros = [];
const confere = (ok, texto) => ok || erros.push(texto);
const sha = createHash("sha256").update(csvEscolas.replaceAll("\r\n", "\n")).digest("hex");
if (oficial.entradas_sha256["escolas-municipais-campina-grande.csv"] !== sha)
  console.warn("Aviso: a lista de escolas mudou depois desta edição. Só os endereços vêm dela; confira se ainda valem.");
const enderecos = new Map(tabela(csvEscolas).map((e) => [e.ordem, e.endereco]));
const FAIXA = ["0 a 20", "20 a 40", "40 a 60", "60 a 80", "80 a 100"];

const usados = new Map();
const escolas = notas.map((p) => {
  const nome = legivel(p.unidade);
  let id = slug(nome);
  usados.set(id, (usados.get(id) ?? 0) + 1);
  if (usados.get(id) > 1) id += `-${usados.get(id)}`;
  const comNota = p.situacao === "com_nota";
  const ruas = ruasDasEscolas.filter((r) => r.ordem === p.ordem).map((r) => ({ nome: r.nome_da_rua, sinistros: Number(r.sinistros) }));
  const parcelas = comNota ? { sinistros: num(p.parcela_sinistros), hierarquia: num(p.parcela_hierarquia), rede: num(p.parcela_extensao), alunos: num(p.parcela_alunos) } : null;

  confere(["com_nota", "sem_rua_no_mapa", "sem_coordenada"].includes(p.situacao), `${nome}: situação desconhecida, ${p.situacao}`);
  confere(comNota === (p.isve !== ""), `${nome}: situação ${p.situacao} com nota "${p.isve}"`);
  if (parcelas) {
    const { sinistros, hierarquia, extensao } = oficial.pesos;
    const risco = sinistros * parcelas.sinistros + hierarquia * parcelas.hierarquia + extensao * parcelas.rede;
    confere(Math.abs(100 * (1 - risco) - p.isve) < 0.051, `${nome}: as parcelas dão ${(100 * (1 - risco)).toFixed(2)}, e a nota é ${p.isve}`);
    const soma = ruas.reduce((s, r) => s + r.sinistros, 0);
    confere(soma === Number(p.sinistros), `${nome}: as ruas somam ${soma} sinistros, e o total é ${p.sinistros}`);
    confere(FAIXA[Math.min(4, Math.floor(p.isve / 20))] === p.faixa, `${nome}: faixa ${p.faixa} não combina com ${p.isve}`);
  }
  return {
    id,
    nome,
    tipo: p.tipologia,
    tipoNome: TIPOS[p.tipologia] ?? p.tipologia,
    bairro: p.bairro ? (BAIRROS[p.bairro] ?? legivel(p.bairro)) : null,
    endereco: legivel(enderecos.get(p.ordem) ?? "").replace(/ S\/n$/i, ", s/n"),
    lat: p.latitude ? +Number(p.latitude).toFixed(6) : null,
    lng: p.longitude ? +Number(p.longitude).toFixed(6) : null,
    alunos: Number(p.alunos) || null,
    situacao: p.situacao,
    // escola sem nota fica sem número nenhum: zero sinistro ali seria falta de dado
    isve: num(p.isve),
    posicao: num(p.posicao),
    prioridade: num(p.prioridade),
    sinistros: comNota ? num(p.sinistros) : null,
    // ruas diferentes; a coluna "ruas" da base conta duas vezes a rua que o mapa traz com duas grafias
    vias: ruas.length,
    parcelas,
    ruas: ruas.filter((r) => r.sinistros > 0),
  };
}).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

const total = (situacao) => escolas.filter((e) => e.situacao === situacao).length;
for (const [s, n] of Object.entries(oficial.situacao_das_escolas)) confere(total(s) === n, `${s}: ${total(s)} escolas, e a edição informa ${n}`);
const porRua = new Map(sinistrosPorRua.map((r) => [r.rua_id, Number(r.sinistros)]));
const ligados = [...porRua.values()].reduce((a, b) => a + b, 0);
confere(ligados === oficial.sinistros_ligados_a_uma_rua, `as ruas somam ${ligados} sinistros, e a edição informa ${oficial.sinistros_ligados_a_uma_rua}`);

// ---------- ruas do mapa; as corrigidas entram no lugar das originais
const RAD = Math.PI / 180;
const M_LAT = 110574, M_LNG = 111320 * Math.cos(-7.23 * RAD); // metros por grau em Campina Grande
function distancia([px, py], [ax, ay], [bx, by]) {
  const X = (v) => v * M_LNG, Y = (v) => v * M_LAT;
  const dx = X(bx - ax), dy = Y(by - ay), qx = X(px - ax), qy = Y(py - ay);
  const t = Math.max(0, Math.min(1, (qx * dx + qy * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(qx - t * dx, qy - t * dy);
}
// Douglas-Peucker, 1,5 m de tolerância: some no zoom do mapa e reduz o arquivo.
function simplifica(l, tol = 1.5) {
  if (l.length < 3) return l;
  let pior = 0, onde = 0;
  for (let k = 1; k < l.length - 1; k++) { const d = distancia(l[k], l[0], l.at(-1)); if (d > pior) { pior = d; onde = k; } }
  return pior <= tol ? [l[0], l.at(-1)] : [...simplifica(l.slice(0, onde + 1), tol).slice(0, -1), ...simplifica(l.slice(onde), tol)];
}
const geometrias = new Map([...viasGeo.features, ...viasCorrigidas.features].map((f) => [String(f.properties.via_id), f.geometry]));
confere(geometrias.size === viasCsv.length, `${geometrias.size} traçados para ${viasCsv.length} vias`);
const vias = viasCsv.map((v) => {
  const g = geometrias.get(v.via_id);
  if (!g) { erros.push(`via ${v.via_id} sem traçado`); return null; }
  const linhas = g.type === "LineString" ? [g.coordinates] : g.coordinates;
  return { n: porRua.get(v.rua_id) ?? 0, l: linhas.map((l) => simplifica(l).map(([x, y]) => [+y.toFixed(5), +x.toFixed(5)])) };
});

if (erros.length) {
  console.error(`Nada foi gravado. ${erros.length} problemas:\n- ${erros.slice(0, 20).join("\n- ")}`);
  process.exit(1);
}

const edicao = {
  nome: oficial.edicao,
  versao: oficial.versao,
  periodo: oficial.edicao.replace("-", " a "),
  inicio: oficial.inicio,
  fim: oficial.fim,
  sinistros: oficial.sinistros_no_periodo,
  sinistrosSemRua: oficial.sinistros_sem_rua_no_mapa,
};
const grava = (f, dados, espaco) => writeFileSync(f, JSON.stringify(dados, null, espaco) + "\n");
grava("src/data/edicao.json", edicao, 2);
grava("src/data/escolas.json", escolas, 1);
grava("src/data/escolas-lista.json", escolas.map(({ id, nome, tipo, bairro, lat, lng, situacao, isve, posicao, prioridade, sinistros }) => ({ id, nome, tipo, bairro, lat, lng, situacao, isve, posicao, prioridade, sinistros })));
grava("public/dados/vias.json", vias);
console.log(`Edição ${edicao.nome}, versão ${edicao.versao}: ${escolas.length} escolas, ${total("com_nota")} com nota, ${vias.length} vias, ${ligados} de ${edicao.sinistros} sinistros em alguma rua.`);

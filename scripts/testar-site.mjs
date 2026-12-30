// Confere o site já compilado (rode "npm run build" antes):
//
//   npm run teste                 tudo
//   npm run teste -- --fotos      também salva as telas em capturas/
//
// Usa o Chrome instalado no computador. Em cada página e largura de tela,
// verifica rolagem lateral, erros no console e as regras WCAG 2.2 A e AA do axe.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { preview } from "astro";
import { chromium } from "playwright";

const fotos = process.argv.includes("--fotos");
if (!existsSync("dist/index.html")) throw new Error('Falta compilar: rode "npm run build".');
if (fotos) mkdirSync("capturas", { recursive: true });
const problemas = [];

// ---------- links internos: todo endereço precisa existir em dist
const htmls = readdirSync("dist", { recursive: true }).map(String).filter((f) => f.endsWith(".html"));
const inicial = readFileSync("dist/index.html", "utf8");
const canonico = new URL(inicial.match(/rel="canonical" href="([^"]+)"/)[1]).pathname;
const base = canonico.replace(/\/$/, "");
let links = 0;
if (!existsSync("dist/compartilhar.png")) problemas.push("falta a imagem de compartilhamento");
for (const f of htmls) {
  const html = readFileSync(join("dist", f), "utf8");
  for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    links++;
    const [rota, ancora] = decodeURI(url).split("?")[0].split("#");
    if (!`${rota}/`.startsWith(`${base}/`)) { problemas.push(`${f}: link fora da pasta do site: ${url}`); continue; }
    const alvo = join("dist", rota.slice(base.length), rota.endsWith("/") ? "index.html" : "");
    if (!existsSync(alvo)) problemas.push(`${f}: link quebrado: ${url}`);
    else if (ancora && !readFileSync(alvo, "utf8").includes(`id="${ancora}"`)) problemas.push(`${f}: âncora inexistente: ${url}`);
  }
}

const servidor = await preview({ root: ".", logLevel: "error", server: { port: 4329 } });
const raiz = `http://localhost:${servidor.port}${base}/`;
// o mesmo comando do "npm run dev", em processo próprio: dentro deste, o NODE_ENV do preview esconderia falhas
// se já houver um "npm run dev" aberto, o Astro responde com o endereço dele, e o teste usa esse
const { NODE_ENV, FORCE_COLOR, ...ambiente } = process.env;
const astro = JSON.parse(readFileSync("node_modules/astro/package.json", "utf8")).bin.astro;
const desenvolvimento = spawn(process.execPath, [join("node_modules/astro", astro), "dev", "--port", "4328"], { env: { ...ambiente, NO_COLOR: "1" } });
process.on("exit", () => desenvolvimento.kill());
let saidaDev = "";
const enderecoDev = new Promise((ok, falha) => {
  const le = (d) => { saidaDev += d; const m = saidaDev.match(/http:\/\/localhost:\d+/); if (m) ok(m[0]); };
  desenvolvimento.stdout.on("data", le);
  desenvolvimento.stderr.on("data", le);
  desenvolvimento.on("exit", () => falha(new Error(`o "npm run dev" não abriu: ${saidaDev.slice(-300)}`)));
});
enderecoDev.catch(() => {});
const navegador = await chromium.launch({ channel: "chrome" });

// as expectativas saem dos dados, para o teste valer também nas próximas edições
const escolas = JSON.parse(readFileSync("src/data/escolas-lista.json", "utf8"));
const edicao = JSON.parse(readFileSync("src/data/edicao.json", "utf8"));
const ordem = escolas.filter((e) => e.isve !== null).sort((a, b) => a.posicao - b.posicao);
const semRua = escolas.find((e) => e.situacao === "sem_rua_no_mapa");
const semLocal = escolas.find((e) => e.situacao === "sem_coordenada");
const ROTAS = { inicio: "", entenda: "entenda/", escolas: "escolas/", escola: "escolas/emef-tiradentes/", "sem-rua": `escolas/${semRua.id}/`, "sem-local": `escolas/${semLocal.id}/`, numeros: "numeros/", metodologia: "metodologia/", sobre: "sobre/", erro: "404.html" };
const LARGURAS = [320, 390, 768, 1280];

async function abrir(rota, largura, extra = {}) {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: largura < 700 ? 800 : 900 }, isMobile: largura < 700, hasTouch: largura < 700, reducedMotion: "reduce", ...extra });
  const p = await ctx.newPage();
  p.on("console", (m) => m.type() === "error" && problemas.push(`${rota || "início"} @${largura}: console: ${m.text()}`));
  p.on("pageerror", (e) => problemas.push(`${rota || "início"} @${largura}: erro: ${e.message}`));
  await p.goto(raiz + rota, { waitUntil: "networkidle" });
  return p;
}
async function confere(nome, rota, largura) {
  const p = await abrir(rota, largura);
  const sobra = await p.evaluate(() => {
    const w = document.documentElement.clientWidth;
    return document.documentElement.scrollWidth > w ? [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > w + 1).slice(0, 3).map((e) => e.outerHTML.slice(0, 120)) : null;
  });
  if (sobra) problemas.push(`${nome} @${largura}: rolagem lateral: ${sobra.join(" | ")}`);
  const axe = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  for (const v of axe.violations) problemas.push(`${nome} @${largura}: axe ${v.id}: ${v.help} (${v.nodes.length}x) ${v.nodes[0].target} ${v.nodes[0].any[0]?.message ?? ""}`);
  if (fotos) await p.screenshot({ path: `capturas/${nome}-${largura}.png`, fullPage: true });
  await p.context().close();
}

// ---------- caminhos de uso
const espera = (ok, texto) => ok || problemas.push(`uso: ${texto}`);
const usos = [
  async function buscaPeloTeclado() {
    const p = await abrir("404.html", 390);
    const campo = p.getByRole("combobox");
    await campo.fill("bodocongo");
    await p.getByRole("option").first().waitFor();
    if (fotos) await p.screenshot({ path: "capturas/uso-busca.png" });
    await campo.fill("tiradentes");
    await p.getByRole("option", { name: /Tiradentes/ }).waitFor();
    await campo.press("Enter");
    await p.waitForURL("**/escolas/emef-tiradentes/");
    espera((await p.locator("h1").innerText()) === "EMEF Tiradentes", "a busca não abriu a escola");
    const botao = await p.getByRole("link", { name: "Ver no mapa da cidade" }).boundingBox();
    espera(botao && botao.height >= 44, "o botão do mapa perdeu o estilo");
    await p.context().close();
  },
  async function menuNoTopo() {
    for (const largura of [320, 390]) {
      const p = await abrir("escolas/", largura);
      const menu = p.getByRole("navigation", { name: "Principal" });
      espera((await menu.getByRole("link").count()) === 6 && (await menu.getByRole("button").count()) === 0, "o menu precisa das 6 seções, sem submenu");
      const nomes = (await menu.getByRole("link").allInnerTexts()).join(" ");
      espera(nomes === "Mapa Escolas Entenda Números Método Sobre", `ordem do menu: ${nomes}`);
      const apertados = await menu.getByRole("link").evaluateAll((l) => l.filter((a) => a.scrollWidth > a.clientWidth).map((a) => a.textContent.trim()));
      espera(!apertados.length, `nomes não cabem no menu @${largura}: ${apertados}`);
      await p.evaluate(() => window.scrollTo(0, 1500));
      await p.waitForTimeout(200);
      const caixa = await menu.boundingBox();
      espera(caixa.y >= -1 && caixa.y < 8, `o menu não ficou preso no topo @${largura}: ${caixa.y}`);
      await p.context().close();
    }
  },
  async function listaCarregaAoRolar() {
    const p = await abrir("escolas/", 390);
    const itens = p.locator("main ul > li");
    espera((await itens.count()) < escolas.length, "a lista carregou tudo de uma vez");
    for (let i = 0; i < 40 && (await itens.count()) < escolas.length; i++) { await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(100); }
    espera((await itens.count()) === escolas.length, `a lista parou em ${await itens.count()}`);
    await p.context().close();
  },
  async function escolasSemelhantes() {
    const n = ordem.length;
    // [posição da escola, linha em que ela deve aparecer na lista de 11]
    for (const [i, linha] of [[0, 0], [2, 2], [5, 5], [60, 5], [n - 6, 5], [n - 3, 8], [n - 1, 10]]) {
      const p = await abrir(`?escola=${ordem[i].id}`, i % 2 ? 390 : 1280);
      const itens = p.locator("#semelhantes li");
      await itens.first().waitFor();
      espera((await itens.count()) === 11, `semelhantes de ${ordem[i].id}: ${await itens.count()} linhas`);
      const marcada = await itens.evaluateAll((l) => l.findIndex((x) => x.querySelector("[aria-current]")));
      espera(marcada === linha, `${ordem[i].id} na linha ${marcada}, esperava ${linha}`);
      espera((await itens.nth(linha).innerText()).startsWith(`${i + 1}ª`), `posição de ${ordem[i].id}`);
      if (i === 60) {
        await itens.nth(7).getByRole("button").click();
        await p.getByRole("heading", { name: ordem[62].nome, exact: true }).waitFor();
      }
      if (fotos && i < 6) await p.screenshot({ path: `capturas/uso-semelhantes-${i}.png`, fullPage: true });
      await p.context().close();
    }
  },
  async function escolasSemNota() {
    for (const s of [semRua, semLocal]) {
      const p = await abrir(`?escola=${s.id}`, 390);
      await p.getByRole("heading", { name: s.nome, exact: true }).waitFor();
      espera((await p.locator("#semelhantes").count()) === 0, "escola sem nota não tem semelhantes");
      if (fotos) await p.screenshot({ path: `capturas/uso-${s.situacao}.png` });
      await p.goto(`${raiz}escolas/${s.id}/`, { waitUntil: "networkidle" });
      const texto = await p.locator("main").innerText();
      espera(texto.includes("Escola sem nota nesta edição") && !/Prioridade de intervenção|Nota final/.test(texto), `${s.id} aparece com nota`);
      espera((await p.locator(".leaflet-container").count()) === (s.lat === null ? 0 : 1), `mapa da escola ${s.id}`);
      await p.context().close();
    }
  },
  async function dadosNoRepositorio() {
    const p = await abrir("numeros/", 390);
    const url = await p.locator("#t4 ~ p a").getAttribute("href");
    espera(url === "https://github.com/novosurbanoscg/dados/blob/main/datasets/isve-campina-grande-pb/README.md", `link dos dados: ${url}`);
    const r = await p.request.get(url);
    // 429 é o GitHub limitando acessos seguidos, não um link quebrado
    espera(r.ok() || r.status() === 429, `o link dos dados respondeu ${r.status()}`);
    await p.context().close();
  },
  async function edicaoNoAr() {
    for (const rota of ["", "escolas/", "numeros/", "metodologia/", "escolas/emef-tiradentes/"]) {
      const p = await abrir(rota, 390);
      espera((await p.locator("main").innerText()).includes(edicao.nome), `a edição não aparece em ${rota || "início"}`);
      await p.context().close();
    }
  },
  async function polegarNoVinco() {
    const p = await abrir("", 390);
    await p.locator(".leaflet-container canvas").waitFor();
    const q = await p.locator("[data-vinco]").boundingBox();
    const cdp = await p.context().newCDPSession(p);
    const arrasta = async (x, y) => {
      await p.evaluate(() => window.scrollTo(0, 0));
      const toque = (type, dy) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: dy === undefined ? [] : [{ x, y: y + dy }] });
      await toque("touchStart", 0);
      for (let dy = -10; dy >= -150; dy -= 10) { await toque("touchMove", dy); await p.waitForTimeout(16); }
      await toque("touchEnd");
      await p.waitForTimeout(300);
      return p.evaluate(() => window.scrollY);
    };
    if (fotos) await p.screenshot({ path: "capturas/uso-vinco.png" });
    espera((await arrasta(q.x + q.width - 25, q.y + q.height - 35)) > 80, "arrastar no vinco não rolou a página");
    espera((await arrasta(q.x - 80, q.y + 20)) === 0, "arrastar no mapa rolou a página");
    await p.context().close();
  },
  async function controlesDoMapa() {
    // telas baixas, onde o resumo da escola chega mais perto dos botões
    for (const [largura, height] of [[320, 568], [390, 664], [1280, 720]]) {
      const p = await abrir("", largura, { viewport: { width: largura, height } });
      const mapa = p.getByRole("region", { name: "Mapa das escolas" });
      const escala = () => p.locator(".leaflet-control-scale-line").innerText();
      const botao = (name) => p.getByRole("button", { name, exact: true });
      await p.locator(".leaflet-container canvas").waitFor();
      const antes = await escala();
      const pontoInicial = await mapa.locator(".leaflet-map-pane").evaluate((e) => e.style.transform);
      await botao("Aproximar").click();
      await botao("Aproximar").click();
      await p.waitForTimeout(400);
      espera((await escala()) !== antes, `o zoom não mudou @${largura}`);
      await botao("Recentralizar o mapa").click();
      await p.waitForTimeout(400);
      espera((await escala()) === antes, `recentralizar não voltou ao zoom inicial @${largura}`);
      espera((await mapa.locator(".leaflet-map-pane").evaluate((e) => e.style.transform)) === pontoInicial, `recentralizar não voltou ao centro @${largura}`);
      const nomes = botao("Mostrar nomes das ruas");
      await nomes.click();
      espera((await nomes.getAttribute("aria-pressed")) === "true", "o botão de nomes não ficou ligado");
      await p.locator(".leaflet-tile-loaded").first().waitFor({ state: "attached" });
      await nomes.click();
      espera((await p.locator(".leaflet-tile").count()) === 0, "os nomes não saíram do mapa");
      // com uma escola aberta, nenhum botão fica coberto
      await p.goto(`${raiz}?escola=cm-ana-paula`, { waitUntil: "networkidle" });
      await botao("Fechar resumo").waitFor();
      for (const nome of ["Aproximar", "Afastar", "Recentralizar o mapa", "Mostrar nomes das ruas"]) {
        const livre = await botao(nome).evaluate((b) => { b.scrollIntoView({ block: "center" }); const q = b.getBoundingClientRect(); return [[4, 4], [q.width - 4, q.height - 4]].every(([x, y]) => b.contains(document.elementFromPoint(q.x + x, q.y + y))) && q.width >= 44 && q.height >= 44; });
        espera(livre, `botão "${nome}" coberto ou pequeno @${largura}x${height}`);
      }
      if (fotos) await p.screenshot({ path: `capturas/uso-controles-${largura}.png` });
      await p.context().close();
    }
  },
  async function voltarAoTopo() {
    for (const rota of ["", "numeros/", "escolas/emef-tiradentes/"]) {
      const p = await abrir(rota, 390);
      const link = p.getByRole("link", { name: "Voltar ao topo" });
      await link.scrollIntoViewIfNeeded();
      espera((await p.evaluate(() => window.scrollY)) > 100, `a página não rolou: ${rota}`);
      await link.click();
      await p.waitForTimeout(200);
      espera((await p.evaluate(() => window.scrollY)) === 0, `voltar ao topo não funcionou: ${rota}`);
      await p.context().close();
    }
  },
  async function filtrosDaLista() {
    const p = await abrir("escolas/", 390);
    const primeira = () => p.locator("main ul > li").first().innerText();
    espera((await primeira()).includes(ordem[0].isve.toFixed(1).replace(".", ",")), "a lista não começa pela menor nota");
    await p.getByLabel("Ordenar por").selectOption("maior-nota");
    espera(!(await primeira()).includes("s/d"), "escola sem nota no topo da maior nota");
    const malvinas = `${escolas.filter((e) => e.bairro === "Malvinas").length} escolas`;
    await p.getByLabel("Bairro ou distrito").selectOption("Malvinas");
    espera((await p.getByRole("status").first().innerText()) === malvinas, "filtro de bairro");
    await p.reload({ waitUntil: "networkidle" });
    espera((await p.getByRole("status").first().innerText()) === malvinas, "o filtro não voltou pelo endereço");
    await p.context().close();
  },
  async function escolaNoMapa() {
    const p = await abrir("mapa/?escola=emef-tiradentes", 390) /* endereço antigo, leva ao início */;
    await p.getByRole("link", { name: "Ver a escola" }).waitFor();
    await p.getByRole("button", { name: "Mostrar nomes das ruas" }).click();
    await p.locator(".leaflet-tile-loaded").first().waitFor({ state: "attached" });
    await p.evaluate(() => window.scrollTo(0, 0));
    if (fotos) await p.screenshot({ path: "capturas/uso-mapa.png" });
    await p.getByRole("button", { name: "Fechar resumo" }).click();
    const campo = p.getByRole("combobox");
    await campo.fill("liliosa");
    await p.getByRole("option").first().click();
    await p.getByRole("heading", { name: "EMEF Liliosa Barreto" }).waitFor();
    // tocar no ponto da escola, que fica um quinto acima do centro do mapa
    await p.getByRole("button", { name: "Fechar resumo" }).click();
    const q = await p.getByRole("region", { name: "Mapa das escolas" }).boundingBox();
    await p.touchscreen.tap(q.x + q.width / 2, q.y + q.height * 0.3);
    await p.getByRole("heading", { name: "EMEF Liliosa Barreto" }).waitFor();
    await p.context().close();
  },
  // o "npm run dev" monta a página por outro caminho e pode falhar com o site compilado em ordem
  async function mapaEmDesenvolvimento() {
    const p = await abrir("", 1280);
    for (const rota of ["", "escolas/emef-tiradentes/"]) {
      const ruas = p.waitForResponse((r) => r.url().endsWith("dados/vias.json"), { timeout: 30000 });
      ruas.catch(() => {});
      await p.goto(`${await enderecoDev}${base}/${rota}`);
      await p.locator(".leaflet-container canvas").waitFor({ timeout: 30000 });
      espera((await ruas).ok(), `as ruas não carregaram em desenvolvimento: ${rota}`);
    }
    await p.context().close();
  },
];

const tarefas = [
  ...Object.entries(ROTAS).flatMap(([n, r]) => LARGURAS.map((l) => () => confere(n, r, l))),
  ...usos.map((u) => () => u().catch((e) => problemas.push(`uso ${u.name}: ${e.message.split("\n")[0]}`))),
];
const total = tarefas.length;
await Promise.all(Array.from({ length: 4 }, async () => { while (tarefas.length) await tarefas.shift()(); }));
await navegador.close();
await servidor.stop();
desenvolvimento.kill();

console.log(`${htmls.length} páginas, ${links} links internos, ${total} verificações no navegador.`);
if (problemas.length) {
  console.error(`${problemas.length} problemas:\n- ${[...new Set(problemas)].join("\n- ")}`);
  process.exit(1);
}
console.log("Tudo certo.");

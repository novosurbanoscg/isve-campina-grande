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

const ROTAS = { inicio: "", mapa: "mapa/", escolas: "escolas/", escola: "escolas/emef-tiradentes/", "sem-dados": "escolas/emeif-gabriel-soares/", "ruas-divergentes": "escolas/cm-ana-paula/", numeros: "numeros/", metodologia: "metodologia/", sobre: "sobre/", erro: "404.html" };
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
    const p = await abrir("", 390);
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
  async function menuMais() {
    const p = await abrir("", 390);
    await p.getByRole("button", { name: "Mais" }).click();
    await p.getByRole("dialog").getByRole("link", { name: "Metodologia" }).waitFor();
    if (fotos) await p.screenshot({ path: "capturas/uso-menu.png" });
    await p.keyboard.press("Escape");
    await p.getByRole("dialog").waitFor({ state: "detached" });
    espera(await p.getByRole("button", { name: "Mais" }).evaluate((e) => e === document.activeElement), "o foco não voltou ao botão Mais");
    await p.context().close();
  },
  async function filtrosDaLista() {
    const p = await abrir("escolas/", 390);
    const primeira = () => p.locator("main ul > li").first().innerText();
    espera((await primeira()).includes("10,6"), "a lista não começa pela menor nota");
    await p.getByLabel("Ordenar por").selectOption("maior-nota");
    espera(!(await primeira()).includes("Nenhuma rua"), "escola sem dados no topo da maior nota");
    await p.getByLabel("Bairro ou distrito").selectOption("Malvinas");
    espera((await p.getByRole("status").first().innerText()) === "7 escolas", "filtro de bairro");
    await p.reload({ waitUntil: "networkidle" });
    espera((await p.getByRole("status").first().innerText()) === "7 escolas", "o filtro não voltou pelo endereço");
    await p.context().close();
  },
  async function escolaNoMapa() {
    const p = await abrir("mapa/?escola=emef-tiradentes", 390);
    await p.getByRole("link", { name: "Ver a página da escola" }).waitFor();
    await p.getByRole("switch", { name: "Mostrar nomes das ruas" }).click();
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
    for (const rota of ["mapa/", "escolas/emef-tiradentes/"]) {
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

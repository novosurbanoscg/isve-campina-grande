export type EscolaResumo = {
  id: string;
  nome: string;
  tipo: string;
  bairro: string | null;
  lat: number;
  lng: number;
  isve: number;
  prioridade: number;
  sinistros: number;
  /** Nenhuma rua mapeada a 150 m: a nota 100 vem da falta de dado. */
  semDados: boolean;
};

export type Escola = EscolaResumo & {
  tipoNome: string;
  endereco: string;
  alunos: number | null;
  vias: number;
  metrosDeVia: number;
  parcelas: { sinistros: number; hierarquia: number; rede: number; alunos: number };
  ruasConferem: boolean;
  ruas: { nome: string; sinistros: number }[];
};

/** Mesmos cortes do painel original: 0–20, 20–40, 40–60, 60–80, 80–100. */
export const FAIXAS = [
  { ate: 20, intervalo: "0 a 20", nome: "Segurança muito baixa", cor: "#c2301a", texto: "#ffffff" },
  { ate: 40, intervalo: "20 a 40", nome: "Segurança baixa", cor: "#f2622e", texto: "#14121a" },
  { ate: 60, intervalo: "40 a 60", nome: "Segurança média", cor: "#ffd426", texto: "#14121a" },
  { ate: 80, intervalo: "60 a 80", nome: "Segurança alta", cor: "#9cc3f5", texto: "#14121a" },
  { ate: 101, intervalo: "80 a 100", nome: "Segurança muito alta", cor: "#2f6fd0", texto: "#ffffff" },
] as const;
export const SEM_DADOS = { nome: "Sem dados de ruas", cor: "#d9d6df", texto: "#14121a" } as const;

/** Cor das ruas no mapa, pelo número de sinistros registrados nelas. */
export const RUAS = [
  { min: 0, cor: "#4b4658", largura: 1, nome: "nenhum" },
  { min: 1, cor: "#94503a", largura: 1.6, nome: "1 a 3" },
  { min: 4, cor: "#d0562f", largura: 2.2, nome: "4 a 15" },
  { min: 16, cor: "#ff8a5c", largura: 3.4, nome: "16 ou mais" },
] as const;

export const indiceDaFaixa = (isve: number) => FAIXAS.findIndex((f) => isve < f.ate);
export const faixaDe = (e: Pick<EscolaResumo, "isve" | "semDados">) =>
  e.semDados ? SEM_DADOS : FAIXAS[indiceDaFaixa(e.isve)];

/** Pesos do ISVE. Conferidos com a base: reproduzem a nota das 147 unidades. */
export const PESOS = { sinistros: 60, hierarquia: 25, rede: 15 } as const;

const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const inteiro = new Intl.NumberFormat("pt-BR");
export const nota = (n: number) => decimal.format(n);
export const numero = (n: number) => inteiro.format(n);

export const semAcento = (t: string) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Busca por todas as palavras digitadas, em qualquer ordem, no nome e no bairro. */
export function combina(e: Pick<EscolaResumo, "nome" | "bairro">, busca: string) {
  const alvo = semAcento(`${e.nome} ${e.bairro ?? ""}`);
  return semAcento(busca).split(/\s+/).every((p) => alvo.includes(p));
}

export const NOME_DO_TIPO: Record<string, string> = {
  CM: "Creches municipais",
  EMEIF: "EMEIF (infantil e fundamental)",
  EMEF: "EMEF (fundamental)",
  CE: "Clínica-escola",
  CC: "Casa da criança",
};

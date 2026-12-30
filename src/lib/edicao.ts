import edicao from "@/data/edicao.json";

/** A edição do ISVE que está no ar. Vem do "npm run dados"; não edite os números à mão. */
export const EDICAO = edicao;
const PASTA = "https://github.com/novosurbanoscg/dados/blob/main/datasets/isve-campina-grande-pb";
/** README do dataset oficial, a porta de entrada para baixar os dados. */
export const DATASET = `${PASTA}/README.md`;
export const LIMITACOES = `${PASTA}/docs/limitacoes.md`;

const formato = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const dataPorExtenso = (iso: string) => formato.format(new Date(iso));

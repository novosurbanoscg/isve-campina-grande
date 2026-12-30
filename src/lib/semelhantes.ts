import lista from "@/data/escolas-lista.json";
import { temNota, type EscolaResumo } from "@/lib/escolas";

const comNota = (lista as EscolaResumo[]).filter(temNota).sort((a, b) => a.posicao - b.posicao);
export const TOTAL_COM_NOTA = comNota.length;
const DE_CADA_LADO = 5;

/**
 * A escola e as 10 de nota mais parecida, da menor para a maior nota: 5 antes e 5 depois.
 * Perto das pontas a lista continua com 10 vizinhas e a escola aparece na posição real dela.
 */
export function semelhantes(id: string) {
  const i = comNota.findIndex((e) => e.id === id);
  if (i < 0) return [];
  const tamanho = 2 * DE_CADA_LADO + 1;
  const inicio = Math.max(0, Math.min(i - DE_CADA_LADO, comNota.length - tamanho));
  return comNota.slice(inicio, inicio + tamanho).map((escola) => ({ escola, posicao: escola.posicao }));
}

/** Menu do site: todas as seções, sem submenu. O cabeçalho e o rodapé leem daqui; os ícones ficam em Base.astro. */
export const PAGINAS = [
  { rota: "", nome: "Mapa" },
  { rota: "escolas/", nome: "Escolas" },
  { rota: "entenda/", nome: "Entenda" },
  { rota: "numeros/", nome: "Números" },
  { rota: "metodologia/", nome: "Método" },
  { rota: "sobre/", nome: "Sobre" },
] as const;

export const REPOSITORIO = "https://github.com/novosurbanoscg/isve-campina-grande";

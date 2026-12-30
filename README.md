# ISVE Campina Grande

Site do Índice de Segurança Viária Escolar (ISVE), do [Coletivo Novos Urbanos](https://github.com/novosurbanoscg). Ele dá uma nota de 0 a 100 para a segurança no trânsito em volta das escolas e creches municipais de Campina Grande, na Paraíba. A edição que está no ar fica em `src/data/edicao.json`.

Endereço do site: <https://novosurbanoscg.github.io/isve-campina-grande/>

## Rodar no seu computador

Você precisa do [Node.js](https://nodejs.org) 22.23.4 ou mais novo (a publicação usa o 24) e do Git.

```bash
git clone https://github.com/novosurbanoscg/isve-campina-grande.git
cd isve-campina-grande
npm install
npm run dev
```

Abra <http://localhost:4321/isve-campina-grande/>. O endereço inclui a pasta `/isve-campina-grande/` para ficar igual ao site publicado. A página se atualiza sozinha quando você salva um arquivo.

Para ver no celular, com os dois aparelhos na mesma rede Wi-Fi, rode `npm run dev -- --host` e abra no celular o endereço "Network" que aparece no terminal.

### Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Abre o site em modo de desenvolvimento |
| `npm run build` | Confere os tipos e gera o site final em `dist/` |
| `npm run preview` | Abre o site gerado pelo `build` |
| `npm run teste` | Testa o site gerado (links, celular, erros e acessibilidade) e o mapa em modo de desenvolvimento |
| `npm run dados` | Traz a edição mais nova do ISVE do [repositório de dados](https://github.com/novosurbanoscg/dados) |

O `npm run teste` usa o Google Chrome instalado no computador e precisa de internet para o fundo do mapa. Rode `npm run build` antes. Com `npm run teste -- --fotos`, ele também salva as telas na pasta `capturas/`.

### Atualizar os pacotes

Use `npm update`. Não use `npm audit fix --force`: ele pode trocar o Astro 7 por uma versão antiga, incompatível com os outros pacotes, e o mapa deixa de abrir. Depois de atualizar, rode `npm run build` e `npm run teste`.

Se o mapa não abrir no `npm run dev`, pare o servidor, rode `npm ci` para voltar às versões do projeto e inicie de novo.

## Publicação no GitHub Pages

A action em [`.github/workflows/publicar.yml`](.github/workflows/publicar.yml) publica o site sempre que a branch `main` recebe uma mudança. Em pull requests para a `main`, ela só confere se o site compila.

### Ligar pela primeira vez

É preciso ser admin do repositório:

1. Na aba [Actions](https://github.com/novosurbanoscg/isve-campina-grande/actions), clique no botão que habilita os workflows. O GitHub os deixa desligados em forks.
2. Em [Settings > Pages](https://github.com/novosurbanoscg/isve-campina-grande/settings/pages), no campo **Source**, escolha **GitHub Actions**.
3. Atualize a `main`, ou abra Actions > **Publicar no GitHub Pages** > **Run workflow**.

O endereço publicado aparece no fim da execução. Se ela falhar em `configure-pages`, o passo 2 ainda não foi feito.

### Domínio próprio

Configure o domínio em Settings > Pages. A action lê o endereço de lá, sem mudança no código. Atualize só os endereços deste README.

## Como o projeto é organizado

O site usa [Astro](https://astro.build), que gera páginas HTML prontas, e [React](https://react.dev) só nas partes interativas: busca, lista e mapa.

| Pasta | O que tem |
| --- | --- |
| `src/pages/` | Uma página por arquivo. `escolas/[id].astro` gera a página de cada escola |
| `src/components/ui/` | Componentes do [shadcn/ui](https://ui.shadcn.com), já com a nossa identidade |
| `src/components/` | Peças do site: busca, lista, mapa, régua, gráficos |
| `src/layouts/Base.astro` | Cabeçalho com o menu e rodapé |
| `src/data/` | Dados da edição no ar, gerados pelo `npm run dados`. Não edite à mão |
| `src/lib/` | Itens do menu (`navegacao.ts`), edição (`edicao.ts`), faixas do ISVE e funções de apoio |
| `src/styles/global.css` | Cores, letras e sombras da identidade visual |
| `public/dados/` | Ruas simplificadas para o mapa |
| `scripts/` | Preparo dos dados e testes |

### Mudar a identidade visual

As cores e letras ficam no bloco `@theme` de `src/styles/global.css`. As cores das faixas do ISVE também estão em `src/lib/escolas.ts`, porque o mapa precisa delas.

### Adicionar um componente

```bash
npx shadcn@latest add tooltip
```

O código entra em `src/components/ui/` e pode ser editado. Os componentes partem do [Radix](https://www.radix-ui.com), que cuida do teclado e dos leitores de tela. Ajuste o tamanho para pelo menos 44 px de altura no toque e traduza os textos que vierem em inglês.

### Publicar uma nova edição do ISVE

O cálculo não é feito aqui. As notas oficiais vêm do dataset [`isve-campina-grande-pb`](https://github.com/novosurbanoscg/dados/blob/main/datasets/isve-campina-grande-pb/README.md), que explica como criar uma edição. Depois que ela estiver na `main` de lá:

1. Rode `npm run dados`. Ele baixa a edição mais nova e atualiza as notas, o mapa, o período e os totais do site.
2. Rode `npm run build` e `npm run teste`.
3. Leia as páginas Entenda, Números e Método, e abra o pull request.

O comando confere os dados antes de gravar: se as parcelas não derem a nota ou a soma das ruas não bater com o total da escola, ele para e mostra o problema.

Para usar uma edição específica, rode `npm run dados -- 2021-2025`. Para ler de um clone no seu computador, acrescente `--pasta ../dados`.

### Escolas sem nota

Escola sem rua mapeada a 150 m ou sem localização confirmada não recebe nota. O site mostra "s/d" e explica o motivo. Quem não tem localização aparece na lista e na busca, mas não no mapa.

## Créditos

Coordenação técnica do índice: Filipe Santiago Luna. Sinistros: STTP Campina Grande. Escolas: Secretaria de Educação de Campina Grande. Ruas: © colaboradores do [OpenStreetMap](https://www.openstreetmap.org/copyright). Projeto viabilizado por edital da União dos Ciclistas do Brasil (UCB).

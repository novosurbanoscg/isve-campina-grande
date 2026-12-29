# ISVE Campina Grande

Site do Índice de Segurança Viária Escolar (ISVE), do [Coletivo Novos Urbanos](https://github.com/novosurbanoscg). Ele dá uma nota de 0 a 100 para a segurança no trânsito em volta das 147 escolas e creches municipais de Campina Grande, na Paraíba.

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
| `npm run dados` | Refaz os arquivos do site a partir das bases em `public/dados/` |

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

O site usa [Astro](https://astro.build), que gera páginas HTML prontas, e [React](https://react.dev) só nas partes interativas: busca, lista, mapa e menu do celular.

| Pasta | O que tem |
| --- | --- |
| `src/pages/` | Uma página por arquivo. `escolas/[id].astro` gera a página de cada escola |
| `src/components/ui/` | Componentes do [shadcn/ui](https://ui.shadcn.com), já com a nossa identidade |
| `src/components/` | Peças do site: busca, lista, mapa, régua, gráficos |
| `src/layouts/Base.astro` | Cabeçalho, barra do celular e rodapé |
| `src/lib/` | Itens do menu, faixas do ISVE e funções de apoio |
| `src/styles/global.css` | Cores, letras e sombras da identidade visual |
| `public/dados/` | Bases abertas e as ruas simplificadas para o mapa |
| `scripts/` | Preparo dos dados e testes |

### Mudar a identidade visual

As cores e letras ficam no bloco `@theme` de `src/styles/global.css`. As cores das faixas do ISVE também estão em `src/lib/escolas.ts`, porque o mapa precisa delas.

### Adicionar um componente

```bash
npx shadcn@latest add tooltip
```

O código entra em `src/components/ui/` e pode ser editado. Os componentes partem do [Radix](https://www.radix-ui.com), que cuida do teclado e dos leitores de tela. Ajuste o tamanho para pelo menos 44 px de altura no toque e traduza os textos que vierem em inglês.

### Atualizar os dados

1. Troque `escolas_isve_final.geojson` e `vias_isve.gpkg` em `public/dados/`, com os mesmos nomes de colunas.
2. Rode `npm run dados`.
3. Leia os avisos: o script refaz a contagem de ruas e sinistros de cada escola e aponta as que não batem com a base.
4. Rode `npm run build` e `npm run teste`.

O script não recalcula o ISVE. Ele usa a nota que está na base.

### Pontos conhecidos da base

- **Assis Chateaubriand com duas grafias.** A avenida aparece também como "Assis Chateubriand". Os 175 sinistros dela não entraram no total da CM Ana Paula nem no da EMEIF Monsenhor Sales. O site mostra a nota publicada e esconde a lista de ruas dessas duas escolas.
- **Escolas sem rua mapeada.** Em 9 escolas rurais não há rua a 150 m, e a conta resulta em 100. O site mostra "sem dados" no lugar da nota.

## Créditos

Coordenação técnica do índice: Filipe Santiago Luna. Sinistros: STTP Campina Grande, 2021 a 2025. Escolas: Secretaria de Educação de Campina Grande. Ruas: © colaboradores do [OpenStreetMap](https://www.openstreetmap.org/copyright). Projeto viabilizado por edital da União dos Ciclistas do Brasil (UCB).

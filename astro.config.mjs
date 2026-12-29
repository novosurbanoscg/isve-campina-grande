import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

// No GitHub Pages, a action informa o endereço e a pasta do site por estas
// variáveis. Fora de lá, valem os padrões abaixo.
export default defineConfig({
  site: process.env.SITE_URL || "https://novosurbanoscg.github.io",
  base: process.env.SITE_URL ? process.env.SITE_BASE || "/" : "/isve-campina-grande",
  trailingSlash: "always",
  integrations: [react(), sitemap({ filter: (url) => !url.endsWith("/mapa/") })],
  vite: { plugins: [tailwindcss()] },
});

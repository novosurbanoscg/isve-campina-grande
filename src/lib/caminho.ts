/** Endereço interno do site, já com a pasta em que ele está publicado. */
export function caminho(rota = "") {
  return `${import.meta.env.BASE_URL.replace(/\/$/, "")}/${rota.replace(/^\//, "")}`;
}

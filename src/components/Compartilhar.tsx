import { useState } from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Compartilhar({ titulo }: { titulo: string }) {
  const [aviso, setAviso] = useState("");
  async function enviar() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: titulo, url });
      else {
        await navigator.clipboard.writeText(url);
        setAviso("Link copiado.");
      }
    } catch (e) {
      // fechar a janela de compartilhar também cai aqui, e não é um erro
      if ((e as Error).name !== "AbortError") setAviso("Não deu para copiar. Use o endereço na barra do navegador.");
    }
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <Button variant="outline" onClick={enviar}><Share2 aria-hidden="true" />Compartilhar</Button>
      <span role="status" className="font-bold">{aviso}</span>
    </span>
  );
}

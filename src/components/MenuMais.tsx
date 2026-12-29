import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

type Item = { href: string; nome: string; atual: boolean };

/** Último botão da barra do celular: abre as páginas que não cabem nela. */
export function MenuMais({ itens }: { itens: Item[] }) {
  const atual = itens.some((i) => i.atual);
  return (
    <Sheet>
      <SheetTrigger className="flex h-16 w-full flex-col items-center justify-center gap-0.5 text-sm font-bold data-[atual=true]:bg-sol data-[atual=true]:text-ink" data-atual={atual}>
        <Menu className="size-6" aria-hidden="true" />
        Mais
      </SheetTrigger>
      <SheetContent side="bottom" className="rounded-t-2xl border-t-2 bg-papel pb-[env(safe-area-inset-bottom)]">
        <SheetHeader>
          <SheetTitle className="text-xl">Mais páginas</SheetTitle>
          <SheetDescription>Como a nota é calculada e quem faz o ISVE.</SheetDescription>
        </SheetHeader>
        <ul className="space-y-2 px-4 pb-6">
          {itens.map((i) => (
            <li key={i.href}>
              <a href={i.href} aria-current={i.atual ? "page" : undefined} className="flex min-h-13 items-center rounded-lg border-2 border-ink bg-white px-4 text-lg font-bold aria-[current=page]:bg-sol">
                {i.nome}
              </a>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}

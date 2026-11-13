import type { ReactNode } from "react";

import { POLITICOMETRO } from "@/lib/politicometro";

/** Indicação do Politicômetro onde este site ainda não tem o conteúdo. */
export default function VejaPoliticometro({
  children,
  href = POLITICOMETRO.inicio,
  rotulo = "Abrir o Politicômetro",
}: {
  children: ReactNode;
  href?: string;
  rotulo?: string;
}) {
  return (
    <p className="nota-externa">
      <strong>Veja também no Politicômetro:</strong> {children}{" "}
      <a href={href} target="_blank" rel="noopener">
        {rotulo} ↗
      </a>
    </p>
  );
}

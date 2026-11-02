"use client";

import { useState } from "react";

export function CopiarPix({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="pix-copia">
      <code>{codigo}</code>
      <button type="button" className="botao secundario" onClick={copiar}>
        {copiado ? "Copiado" : "Copiar código Pix"}
      </button>
    </div>
  );
}

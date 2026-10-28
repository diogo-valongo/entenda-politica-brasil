"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { SessaoPauta } from "@/lib/pauta";

const diaLongo = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});
const NOME_CASA = { camara: "Câmara", senado: "Senado" } as const;
const MAX_EMENTA = 220;

const hojeLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const cortar = (s: string) => (s.length > MAX_EMENTA ? `${s.slice(0, MAX_EMENTA).trimEnd()}…` : s);
const primeiraMaiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Sessões de votação marcadas no Plenário da Câmara e do Senado, com o que está em pauta. */
export default function PautaPlenario({
  sessoes,
  coletadoEm,
  hojeBuild,
}: {
  sessoes: SessaoPauta[];
  coletadoEm: string | null;
  hojeBuild: string;
}) {
  const [hoje, setHoje] = useState(hojeBuild);
  useEffect(() => setHoje(hojeLocal()), []);
  const proximas = sessoes.filter((s) => s.data >= hoje);

  return (
    <div className="pauta">
      {proximas.length === 0 ? (
        <p className="pauta-vazia">
          Nenhuma sessão de votação marcada no Plenário por enquanto. Isso acontece no recesso e quando as Casas ainda
          não divulgaram a pauta da semana.
        </p>
      ) : (
        <ol className="pauta-sessoes">
          {proximas.map((s) => (
            <li key={`${s.casa}-${s.id_externo}-${s.data}`} className={`pauta-sessao ent-${s.casa}`}>
              <div className="pauta-cabeca">
                <span className="ent">{NOME_CASA[s.casa]}</span>
                <strong>{primeiraMaiuscula(diaLongo.format(new Date(`${s.data}T00:00:00Z`)))}</strong>
                {s.hora && <span className="meta">{s.hora.replace(":", "h")}</span>}
                {s.data === hoje && <span className="selo">hoje</span>}
              </div>
              <p className="pauta-tipo">
                {s.tipo}
                {s.situacao && <span className="meta"> · {s.situacao}</span>}
              </p>
              {s.itens.length > 0 ? (
                <ul className="pauta-itens">
                  {s.itens.map((item) => (
                    <li key={item.titulo}>
                      <p className="pauta-item-topo">
                        {item.paginaSite ? (
                          <Link href={item.paginaSite} className="sigla">
                            {item.titulo}
                          </Link>
                        ) : item.url ? (
                          <a href={item.url} className="sigla">
                            {item.titulo}
                          </a>
                        ) : (
                          <span className="sigla">{item.titulo}</span>
                        )}
                        {item.pedido_urgencia && <span className="pauta-marca">Pedido de urgência</span>}
                        {item.urgencia && <span className="pauta-marca">Em urgência</span>}
                      </p>
                      {item.ementa && <p className="pauta-ementa">{cortar(item.ementa)}</p>}
                      {item.relator && <p className="meta">Relatoria: {item.relator}</p>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="discreto">Pauta ainda não divulgada.</p>
              )}
              {s.comunicado && (
                <details className="pauta-comunicado">
                  <summary>Comunicado oficial da sessão</summary>
                  <p>{s.comunicado}</p>
                </details>
              )}
            </li>
          ))}
        </ol>
      )}
      <p className="fonte">
        Fontes: agenda do Plenário nos dados abertos da Câmara e do Senado
        {coletadoEm && `, coletada em ${dataHora.format(new Date(coletadoEm))}`}. A pauta muda com frequência: confira
        no site de cada Casa no dia da sessão.
      </p>
    </div>
  );
}

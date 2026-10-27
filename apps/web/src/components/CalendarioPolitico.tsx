"use client";

import { useEffect, useMemo, useState } from "react";

import { CATEGORIAS, gerarIcs, proximosEventos, type Categoria, type Evento } from "@/lib/calendario";

const mesAno = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const diaMes = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" });
const semana = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });

const tituloMes = (iso: string) => {
  const t = mesAno.format(new Date(`${iso}-01T00:00:00Z`));
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const data = (iso: string) => new Date(`${iso}T00:00:00Z`);
const diasEntre = (de: string, ate: string) => Math.round((data(ate).getTime() - data(de).getTime()) / 86_400_000);
const hojeLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function quandoFalta(hoje: string, e: Evento): string {
  if (e.data <= hoje) return "acontecendo agora";
  const n = diasEntre(hoje, e.data);
  return n === 1 ? "amanhã" : `em ${n} dias`;
}

/** Próximos 12 meses de datas políticas, com filtro por tipo e exportação para a agenda. */
export default function CalendarioPolitico({ hojeBuild }: { hojeBuild: string }) {
  // A página é gerada no build; depois de carregar, o calendário passa a contar a partir de hoje.
  const [hoje, setHoje] = useState(hojeBuild);
  useEffect(() => setHoje(hojeLocal()), []);
  const [ativas, setAtivas] = useState<Categoria[]>(Object.keys(CATEGORIAS) as Categoria[]);

  const eventos = useMemo(
    () => proximosEventos(hoje).filter((e) => ativas.includes(e.categoria)),
    [hoje, ativas],
  );
  const meses = useMemo(() => {
    const grupos = new Map<string, Evento[]>();
    for (const e of eventos) {
      const chave = (e.data < hoje ? hoje : e.data).slice(0, 7);
      grupos.set(chave, [...(grupos.get(chave) ?? []), e]);
    }
    return [...grupos];
  }, [eventos, hoje]);
  const proximo = eventos.find((e) => e.data >= hoje) ?? eventos[0];
  const ics = `data:text/calendar;charset=utf-8,${encodeURIComponent(gerarIcs(eventos))}`;

  function alternar(c: Categoria) {
    setAtivas((atual) => (atual.includes(c) ? (atual.length > 1 ? atual.filter((x) => x !== c) : atual) : [...atual, c]));
  }

  return (
    <div className="calendario">
      <div className="calendario-barra">
        <div className="chips" role="group" aria-label="Mostrar">
          {(Object.keys(CATEGORIAS) as Categoria[]).map((c) => (
            <button
              key={c}
              type="button"
              className={`chip chip-ent ent-${CATEGORIAS[c].classe}`}
              aria-pressed={ativas.includes(c)}
              onClick={() => alternar(c)}
            >
              {CATEGORIAS[c].nome}
            </button>
          ))}
        </div>
        <a className="botao" href={ics} download="calendario-politico.ics">
          Baixar para sua agenda (.ics)
        </a>
      </div>

      {proximo && (
        <p className={`calendario-proximo ent-${CATEGORIAS[proximo.categoria].classe}`} aria-live="polite">
          <span className="legenda-titulo">Próxima data · {quandoFalta(hoje, proximo)}</span>
          <strong>{proximo.titulo}</strong>
          <span>{diaMes.format(data(proximo.data))}</span>
        </p>
      )}

      {meses.map(([mes, lista]) => (
        <section key={mes} className="calendario-mes" aria-label={tituloMes(mes)}>
          <h3>{tituloMes(mes)}</h3>
          <ol>
            {lista.map((e) => {
              const classe = CATEGORIAS[e.categoria].classe;
              const passado = e.data < hoje;
              return (
                <li key={e.id} className={`evento ent-${classe}${e === proximo ? " proximo" : ""}`}>
                  <time className="evento-data" dateTime={e.data}>
                    <span className="evento-dia">{passado ? "hoje" : data(e.data).getUTCDate()}</span>
                    <span className="evento-semana">{passado ? "em curso" : semana.format(data(e.data)).replace(".", "")}</span>
                  </time>
                  <div className="evento-corpo">
                    <p className="evento-topo">
                      <span className="ent">{CATEGORIAS[e.categoria].nome}</span>
                      {e.fim && (
                        <span className="meta">
                          {diaMes.format(data(e.data))} a {diaMes.format(data(e.fim))}
                        </span>
                      )}
                    </p>
                    <strong className="evento-titulo">{e.titulo}</strong>
                    <p>{e.descricao}</p>
                    {e.atencao && (
                      <p className="evento-atencao">
                        <b>Fique de olho:</b> {e.atencao}
                      </p>
                    )}
                    <p className="fonte">Fonte: {e.fonte}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      <p className="discreto">
        Datas e prazos previstos em lei. Quando a data cai num fim de semana, o ato pode acontecer num dia útil próximo, e
        o Congresso pode ser convocado durante o recesso.
      </p>
    </div>
  );
}

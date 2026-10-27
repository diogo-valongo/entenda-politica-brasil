"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import {
  type Filtros,
  FILTROS_VAZIOS,
  LIMITE_AUTO_EXPANDIR,
  NOME_CASA,
  agruparPorCasa,
  alternarItem,
  contarPartidos,
  estaAberto,
  filtrar,
} from "@/lib/congresso";
import type { Casa, Parlamentar } from "@/lib/tipos";

export type PessoaMapa = Pick<
  Parlamentar,
  "fonte" | "id_externo" | "nome_publico" | "nome_civil" | "partido" | "uf" | "slugSite" | "url_foto"
>;

/** Abaixo desta fatia do plenário, a sigla não cabe na barra e fica só na dica. */
const FATIA_COM_ROTULO = 0.045;

function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}

function iniciais(nome: string): string {
  const partes = nome.split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

/**
 * A composição da Casa numa barra só: cada partido ocupa a fatia das cadeiras que tem.
 * Clicar numa fatia liga ou desliga o filtro daquele partido.
 */
function Plenario({
  casa,
  pessoas,
  escolhidos,
  alternar,
}: {
  casa: Casa;
  pessoas: Parlamentar[];
  escolhidos: string[];
  alternar: (sigla: string) => void;
}) {
  const partidos = contarPartidos(pessoas);
  return (
    <div className="plenario" role="group" aria-label={`Cadeiras por partido: ${NOME_CASA[casa]}`}>
      {partidos.map(({ sigla, total }) => {
        const fatia = total / pessoas.length;
        const ativo = escolhidos.length === 0 || escolhidos.includes(sigla);
        return (
          <button
            key={sigla}
            type="button"
            className="fatia"
            style={{ flexGrow: total }}
            aria-pressed={escolhidos.includes(sigla)}
            data-apagado={!ativo || undefined}
            title={`${sigla}: ${plural(total, "cadeira", "cadeiras")} (${Math.round(fatia * 100)}%)`}
            onClick={() => alternar(sigla)}
          >
            {fatia >= FATIA_COM_ROTULO ? sigla : <span className="so-leitor">{sigla}</span>}
          </button>
        );
      })}
    </div>
  );
}

function CartaoPessoa({ p }: { p: Parlamentar }) {
  return (
    <li>
      <Link className="pessoa" href={`/pessoa/${p.slugSite}/`}>
        {p.url_foto ? (
          <img className="pessoa-foto" src={p.url_foto} alt="" loading="lazy" />
        ) : (
          <span className="pessoa-foto" aria-hidden="true">
            {iniciais(p.nome_publico)}
          </span>
        )}
        <span className="pessoa-nome">{p.nome_publico}</span>
        <span className="meta">{p.uf}</span>
      </Link>
    </li>
  );
}

export default function MapaPoder({ pessoas }: { pessoas: PessoaMapa[] }) {
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VAZIOS);
  const [abertos, setAbertos] = useState<Set<string>>(new Set());

  const lista = pessoas as Parlamentar[];
  const ufs = useMemo(() => [...new Set(lista.map((p) => p.uf))].sort(), [lista]);
  // Chips e barras de cadeiras respeitam os outros filtros, para mostrar só partidos com gente visível.
  const semPartido = useMemo(() => filtrar(lista, { ...filtros, partidos: [] }), [lista, filtros]);
  const partidos = useMemo(() => contarPartidos(semPartido), [semPartido]);
  const visiveis = useMemo(() => filtrar(lista, filtros), [lista, filtros]);
  const grupos = useMemo(() => agruparPorCasa(visiveis), [visiveis]);
  // Com poucos resultados, tudo já vem aberto e o cabeçalho do partido deixa de ser botão.
  const tudoAberto = visiveis.length <= LIMITE_AUTO_EXPANDIR;

  const alternarAberto = (id: string) =>
    setAbertos((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });

  const alternarPartido = (sigla: string) =>
    setFiltros((f) => ({
      ...f,
      partidos: f.partidos.includes(sigla)
        ? f.partidos.filter((s) => s !== sigla)
        : [...f.partidos, sigla],
    }));

  const alternarCasa = (casa: Casa) => setFiltros((f) => ({ ...f, casas: alternarItem(f.casas, casa) }));

  return (
    <div className="mapa">
      <div className="filtros">
        <fieldset>
          <legend>Buscar</legend>
          <input
            id="busca"
            type="search"
            placeholder="Nome do parlamentar"
            value={filtros.busca}
            onChange={(e) => setFiltros((f) => ({ ...f, busca: e.target.value }))}
          />
        </fieldset>

        <fieldset>
          <legend>Partido</legend>
          <div className="chips">
            {partidos.map(({ sigla, total }) => (
              <button
                key={sigla}
                type="button"
                className="chip"
                aria-pressed={filtros.partidos.includes(sigla)}
                onClick={() => alternarPartido(sigla)}
              >
                {sigla}
                <small>{total}</small>
              </button>
            ))}
          </div>
          {filtros.partidos.length > 0 && (
            <button
              type="button"
              className="botao-texto"
              onClick={() => setFiltros((f) => ({ ...f, partidos: [] }))}
            >
              Mostrar todos os partidos
            </button>
          )}
        </fieldset>

        <fieldset>
          <legend>Estado</legend>
          <select
            id="uf"
            value={filtros.uf ?? ""}
            onChange={(e) => setFiltros((f) => ({ ...f, uf: e.target.value || null }))}
          >
            <option value="">Todos os estados</option>
            {ufs.map((uf) => (
              <option key={uf} value={uf}>
                {uf}
              </option>
            ))}
          </select>
        </fieldset>

        <fieldset>
          <legend>Casa</legend>
          <div className="casas">
            {(["camara", "senado"] as Casa[]).map((casa) => (
              <label key={casa}>
                <input
                  id={`casa-${casa}`}
                  type="checkbox"
                  checked={filtros.casas.length === 0 || filtros.casas.includes(casa)}
                  onChange={() => alternarCasa(casa)}
                />{" "}
                {casa === "camara" ? "Câmara" : "Senado"}
              </label>
            ))}
          </div>
        </fieldset>

        <p className="discreto" aria-live="polite">
          {plural(visiveis.length, "parlamentar encontrado", "parlamentares encontrados")}.
        </p>
      </div>

      <div className="congresso">
        {grupos.length === 0 && (
          <p className="discreto">Ninguém com esses filtros. Tente outro nome, estado ou partido.</p>
        )}
        {grupos.map((g) => (
          <section key={g.casa} className="casa" aria-labelledby={`titulo-${g.casa}`}>
            <header className="casa-topo">
              <h3 id={`titulo-${g.casa}`}>{g.nome}</h3>
              <span className="meta">
                {plural(g.total, g.casa === "camara" ? "deputado" : "senador", g.casa === "camara" ? "deputados" : "senadores")}
              </span>
            </header>
            <Plenario
              casa={g.casa}
              pessoas={semPartido.filter((p) => p.fonte === g.casa)}
              escolhidos={filtros.partidos}
              alternar={alternarPartido}
            />

            <ul className="partidos">
              {g.partidos.map((pt) => {
                const aberto = estaAberto(pt.id, visiveis.length, abertos);
                return (
                  <li key={pt.id}>
                    <button
                      type="button"
                      className="partido"
                      aria-expanded={aberto}
                      aria-controls={`lista-${pt.id}`}
                      disabled={tudoAberto}
                      onClick={() => alternarAberto(pt.id)}
                    >
                      <span className="partido-sigla">{pt.sigla}</span>
                      <span className="partido-barra" aria-hidden="true">
                        <span style={{ width: `${(pt.total / g.total) * 100}%` }} />
                      </span>
                      <span className="meta">{pt.total}</span>
                    </button>
                    {aberto && (
                      <ul className="pessoas" id={`lista-${pt.id}`}>
                        {pt.pessoas.map((p) => (
                          <CartaoPessoa key={p.slugSite} p={p} />
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="fonte">Fonte: {Object.values(NOME_CASA).join(" e ")}, dados abertos.</p>
      </div>
    </div>
  );
}

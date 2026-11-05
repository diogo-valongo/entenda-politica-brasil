import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import ResumoSimples from "@/components/ResumoSimples";
import { formatarData } from "@/lib/fontes";
import {
  autoria,
  carregarProjetos,
  indicePerfis,
  placar,
  porPartido,
  rotulo,
  slugProposicao,
  statusDe,
  urlOficial,
  votacoesDa,
  votacoesDecisivas,
} from "@/lib/projetos";
import { resumoDe } from "@/lib/resumos";
import { nomeTema, temasDe } from "@/lib/temas";
import type { Casa, Proposicao, Votacao, Voto } from "@/lib/tipos";

interface Props {
  params: Promise<{ slug: string }>;
}

const NOME_CASA: Record<Casa, string> = { camara: "Câmara dos Deputados", senado: "Senado Federal" };
const CATEGORIA = {
  constitucional: "Mudança na Constituição",
  legislativa: "Lei",
  estrutural: "Orçamento e gastos",
};

function buscar(slug: string): Proposicao | undefined {
  return carregarProjetos().proposicoes.find((p) => slugProposicao(p.chave) === slug);
}

export function generateStaticParams() {
  return carregarProjetos().proposicoes.map((p) => ({ slug: slugProposicao(p.chave) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = buscar((await params).slug);
  return p ? { title: rotulo(p), description: resumoDe(p)?.em_uma_frase ?? p.ementa } : {};
}

function ListaVotos({ casa, votos }: { casa: Casa; votos: Voto[] }) {
  const perfis = indicePerfis();
  return (
    <div className="grupos-partido">
      {porPartido(votos).map(({ partido, votos: lista }) => (
        <details key={partido}>
          <summary>
            <strong>{partido}</strong> <span className="meta">{lista.length}</span>
          </summary>
          <ul>
            {lista.map((v) => {
              const perfil = perfis.get(`${casa}:${v.id_parlamentar}`);
              return (
                <li key={v.id_parlamentar}>
                  {perfil ? <Link href={`/pessoa/${perfil.slugSite}/`}>{v.nome}</Link> : v.nome}
                  {v.uf && <span className="meta"> {v.uf}</span>}
                </li>
              );
            })}
          </ul>
        </details>
      ))}
    </div>
  );
}

function Autoria({ p }: { p: Proposicao }) {
  const { principais, outros } = autoria(p);
  if (principais.length === 0) return null;
  return (
    <p className="autoria">
      <span className="autoria-rotulo">{principais.length > 1 ? "Autores" : "Autoria"}</span>{" "}
      {principais.map((a, i) => (
        <span key={`${a.nome}-${i}`}>
          {i > 0 && (i === principais.length - 1 ? " e " : ", ")}
          {a.href ? <Link href={a.href}>{a.nome}</Link> : <strong>{a.nome}</strong>}
          {a.detalhe && <span className="meta"> ({a.detalhe})</span>}
        </span>
      ))}
      {outros > 0 && (
        <span className="meta">
          {" "}
          · mais {outros} {outros === 1 ? "parlamentar assinou" : "parlamentares assinaram"} em apoio
        </span>
      )}
    </p>
  );
}

function Decisiva({ v }: { v: Votacao }) {
  const sim = v.votos.filter((x) => x.voto === "Sim");
  const nao = v.votos.filter((x) => x.voto === "Não");
  const p = placar(v);
  return (
    <section className="decisiva">
      <h3>
        {NOME_CASA[v.casa]}, {formatarData(v.data)}
      </h3>
      <p className="discreto">
        {v.descricao} Resultado:{" "}
        {v.aprovada === null ? "não informado" : v.aprovada ? "aprovado" : "rejeitado"}. Placar: {p.sim}{" "}
        Sim, {p.nao} Não, {p.outros} outros votos.
      </p>
      <div className="lados">
        <div>
          <h4>Apoiaram (votaram Sim): {sim.length}</h4>
          <ListaVotos casa={v.casa} votos={sim} />
        </div>
        <div>
          <h4>Se opuseram (votaram Não): {nao.length}</h4>
          <ListaVotos casa={v.casa} votos={nao} />
        </div>
      </div>
      {Object.keys(v.orientacoes).length > 0 && (
        <p className="fonte">
          Orientação das bancadas:{" "}
          {Object.entries(v.orientacoes)
            .map(([b, o]) => `${b}: ${o}`)
            .join(" · ")}
        </p>
      )}
    </section>
  );
}

export default async function Projeto({ params }: Props) {
  const p = buscar((await params).slug);
  if (!p) notFound();
  const todas = votacoesDa(p.chave);
  const decisivas = votacoesDecisivas(p.chave);
  const status = statusDe(p);
  const resumo = resumoDe(p);
  const temas = temasDe(p, resumo);
  const fichas = (["camara", "senado"] as Casa[]).flatMap((casa) => {
    const url = urlOficial(p, casa);
    return url ? [{ casa, url }] : [];
  });

  return (
    <article>
      <p className="rotulo">
        <Link href="/projetos/">Projetos</Link> · {CATEGORIA[p.categoria]}
      </p>
      <h1>{rotulo(p)}</h1>
      {temas.principal !== "outros" && (
        <p className="temas-projeto">
          <span className="meta">Assunto:</span>
          {[temas.principal, ...temas.secundarios].map((t) => (
            <Link key={t} href={`/projetos/?tema=${t}`} title={`Outros projetos sobre ${nomeTema(t)}`}>
              <span className="selo selo-tema">{nomeTema(t)}</span>
            </Link>
          ))}
        </p>
      )}
      <Autoria p={p} />
      <p className="lede">{p.ementa}</p>
      {resumo && <ResumoSimples resumo={resumo} fichaOficial={fichas[0]?.url ?? null} />}
      <p>
        <span className={`selo ${status === "concluido" ? "" : "rascunho"}`}>
          {status === "concluido" ? "concluído" : "em andamento"}
        </span>{" "}
        {p.situacao && <span className="discreto">Situação na Câmara: {p.situacao}</span>}
      </p>

      <h2>Quem apoiou e quem se opôs</h2>
      {decisivas.length === 0 ? (
        <p className="discreto">
          Nenhuma votação nominal sobre o texto da proposta ainda. As votações abaixo são sobre
          procedimentos (urgência, requerimentos, destaques) e não mostram apoio ao conteúdo.
        </p>
      ) : (
        <>
          <p className="discreto">
            Com base na votação mais recente sobre o texto da proposta em cada Casa. Clique em um
            partido para ver os nomes.{" "}
            <Link href="/metodologia/#apoio">Como escolhemos essa votação</Link>.
          </p>
          {decisivas.map((v) => (
            <Decisiva key={`${v.casa}-${v.id_externo}`} v={v} />
          ))}
        </>
      )}

      <h2>Todas as votações nominais</h2>
      <div className="rolagem">
        <table className="tabela">
          <thead>
            <tr>
              <th>Data</th>
              <th>Casa</th>
              <th>O que foi votado</th>
              <th>Sim</th>
              <th>Não</th>
            </tr>
          </thead>
          <tbody>
            {todas.map((v) => {
              const pl = placar(v);
              return (
                <tr key={`${v.casa}-${v.id_externo}`}>
                  <td>{v.data.split("-").reverse().join("/")}</td>
                  <td>{v.casa === "camara" ? "Câmara" : "Senado"}</td>
                  <td>
                    {v.descricao}
                    {!v.merito && <span className="meta"> (procedimento)</span>}
                  </td>
                  <td>{pl.sim}</td>
                  <td>{pl.nao}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2>Fontes</h2>
      <ul className="fonte">
        {fichas.map(({ casa, url }) => (
          <li key={casa}>
            Ficha no {casa === "camara" ? "site da Câmara" : "site do Senado"}: <a href={url}>{url}</a>
          </li>
        ))}
        {resumo?.url_texto && (
          <li>
            Texto integral usado no resumo: <a href={resumo.url_texto}>{resumo.url_texto}</a>
          </li>
        )}
      </ul>
    </article>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buscarPorSlug, carregarBase } from "@/lib/dados";
import {
  SUBSIDIO,
  formatarData,
  formatarDataHora,
  formatarReal,
  urlApi,
  urlPerfilOficial,
} from "@/lib/fontes";
import EmendasParlamentar from "@/components/EmendasParlamentar";
import GastosCota from "@/components/GastosCota";
import ModeloMensagem from "@/components/ModeloMensagem";
import { Bens, Sancoes, Trajetoria } from "@/components/TrajetoriaTse";
import { carregarDespesas, despesasDe } from "@/lib/despesas";
import { carregarEmendas, emendasDe } from "@/lib/emendas";
import { carregarTse, tseDe } from "@/lib/tse";
import { NOME_CASA, SEM_PARTIDO } from "@/lib/congresso";
import { rotulo, slugProposicao, urlOficial, votosDaPessoa } from "@/lib/projetos";
import { resumoDe } from "@/lib/resumos";
import { legendaVotos, orientacaoDoPartido } from "@/lib/votos";
import VotosRecentes, { type ItemVoto } from "@/components/VotosRecentes";

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return carregarBase().parlamentares.map((p) => ({ slug: p.slugSite }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = buscarPorSlug((await params).slug);
  return { title: p ? `${p.nome_publico} (${p.partido ?? SEM_PARTIDO}-${p.uf})` : undefined };
}

export default async function Perfil({ params }: Props) {
  const p = buscarPorSlug((await params).slug);
  if (!p) notFound();
  const meta = carregarBase().meta[p.fonte];
  const votos = votosDaPessoa(p.fonte, p.id_externo);
  const cota = carregarDespesas();
  const tse = carregarTse();
  const historico = tseDe(p.fonte, p.id_externo);
  const itensVoto: ItemVoto[] = votos.map(({ votacao, voto, proposicao }) => {
    const resumo = resumoDe(proposicao);
    return {
      id: `${votacao.casa}-${votacao.id_externo}`,
      casa: votacao.casa,
      data: votacao.data,
      descricao: votacao.descricao,
      aprovada: votacao.aprovada,
      voto,
      proposta: rotulo(proposicao),
      hrefProjeto: `/projetos/${slugProposicao(proposicao.chave)}/`,
      ementa: proposicao.ementa,
      emUmaFrase: resumo?.em_uma_frase ?? null,
      urlTexto: resumo?.url_texto ?? null,
      urlFicha: urlOficial(proposicao, votacao.casa) ?? urlOficial(proposicao, votacao.casa === "camara" ? "senado" : "camara"),
      orientacaoPartido: orientacaoDoPartido(votacao.orientacoes, p.partido),
      orientacaoGoverno: orientacaoDoPartido(votacao.orientacoes, "Governo"),
      partido: p.partido,
    };
  });
  const legenda = legendaVotos(votos.map((v) => ({ voto: v.voto, casa: v.votacao.casa })));
  const participacao = typeof p.extras.participacao === "string" ? p.extras.participacao : null;

  return (
    <article>
      <p className="rotulo">
        <Link href="/mapa/">Quem está no poder</Link> ·{" "}
        <Link href={`/mapa/${p.fonte}/`}>{NOME_CASA[p.fonte]}</Link>
      </p>
      <div className="perfil-topo">
        {p.url_foto && (
          // Foto oficial servida pela própria Casa; o site não guarda cópia.
          <img className="foto" src={p.url_foto} alt={`Foto oficial de ${p.nome_publico}`} />
        )}
        <div>
          <h1>{p.nome_publico}</h1>
          <p className="lede">
            {p.cargo} · {p.partido ?? SEM_PARTIDO} · {p.uf}
          </p>
          {p.nome_civil && p.nome_civil !== p.nome_publico && (
            <p className="discreto">Nome civil: {p.nome_civil}</p>
          )}
        </div>
      </div>

      <dl className="dados">
        <div>
          <dt>Mandato</dt>
          <dd>
            {formatarData(p.inicio_mandato)}
            {p.fim_mandato ? ` a ${formatarData(p.fim_mandato)}` : ""}
          </dd>
        </div>
        {participacao && (
          <div>
            <dt>Condição</dt>
            <dd>{participacao}</dd>
          </div>
        )}
        <div>
          <dt>Subsídio mensal bruto</dt>
          <dd>{formatarReal(SUBSIDIO.valor)}</dd>
        </div>
        {p.email && (
          <div>
            <dt>Contato oficial</dt>
            <dd>
              <a href={`mailto:${p.email}`}>{p.email}</a>
            </dd>
          </div>
        )}
      </dl>
      <p className="fonte">
        O subsídio é o mesmo para todos os deputados e senadores desde{" "}
        {formatarData(SUBSIDIO.vigenteDesde)}. Fonte: <a href={SUBSIDIO.fonte}>{SUBSIDIO.rotuloFonte}</a>.
        A cota para despesas do mandato não é salário e aparece separada, abaixo.
      </p>

      <h2>Trajetória eleitoral</h2>
      <Trajetoria resumo={historico} coletadoEm={tse.coletadoEm} />

      <details className="cobrar">
        <summary>
          <strong>Escreva para {p.nome_publico}</strong>
          <span className="discreto"> · monte uma mensagem curta sobre uma proposta</span>
        </summary>
        <ModeloMensagem email={p.email} destinatario={p.nome_publico} />
        <p className="discreto">
          Outros canais e dicas em <Link href="/aprenda/seu-papel/#canais-oficiais-orgao-por-orgao">Seu papel como cidadão</Link>.
        </p>
      </details>

      <h2>Fontes deste perfil</h2>
      <ul className="fonte">
        <li>
          Registro na API oficial: <a href={urlApi(p)}>{urlApi(p)}</a>
          {meta?.coletado_em && `, coletado em ${formatarDataHora(meta.coletado_em)}`}.
        </li>
        <li>
          Página oficial: <a href={urlPerfilOficial(p)}>{urlPerfilOficial(p)}</a>
        </li>
      </ul>

      <h2>Votos recentes em Plenário</h2>
      {votos.length === 0 ? (
        <p className="discreto">Nenhum voto nominal sobre o texto de uma proposta no período coletado.</p>
      ) : (
        <>
          <p className="discreto">
            As últimas votações sobre o texto de uma proposta. Abra um item para ler a ementa completa,
            ver como o partido orientou e chegar ao texto oficial.
          </p>
          <dl className="voto-legenda" aria-label="O que cada voto quer dizer">
            {legenda.map((s) => (
              <div key={s.rotulo}>
                <dt>
                  <span className={`voto-selo voto-${s.classe}`}>{s.rotulo}</span>
                </dt>
                <dd>{s.explicacao}</dd>
              </div>
            ))}
          </dl>
          <VotosRecentes itens={itensVoto} destinatario={p.nome_publico} cargo={p.cargo} email={p.email} />
          <p className="fonte">
            Por que não aparece a justificativa do voto? Nem a Câmara nem o Senado publicam, nos dados
            abertos, um motivo para cada voto. Quando o parlamentar explica, isso fica em discursos ou em
            declarações de voto anexadas ao processo, sem formato padrão. O mais perto disso que os dados
            trazem é a orientação do partido e do governo, mostrada quando a Câmara a publica (o Senado não
            publica). Perguntar diretamente, com o botão de cada voto, é o caminho mais curto.
          </p>
        </>
      )}

      <h2>Gastos da cota parlamentar</h2>
      <GastosCota
        casa={p.fonte}
        resumo={despesasDe(p.fonte, p.id_externo)}
        medianas={cota.medianas[p.fonte] ?? {}}
        anos={cota.anos}
      />

      <h2>Emendas ao Orçamento</h2>
      <EmendasParlamentar
        resumo={emendasDe(p.fonte, p.id_externo)}
        coletadoEm={carregarEmendas().coletadoEm}
      />

      <h2>Bens declarados ao TSE</h2>
      <Bens resumo={historico} />

      <h2>Sanções em cadastros federais</h2>
      <Sancoes resumo={historico} coletadas={tse.sancoesColetadas} />

      <h2>Em breve neste perfil</h2>
      <p className="discreto">Projetos apresentados e processos na Justiça.</p>
    </article>
  );
}

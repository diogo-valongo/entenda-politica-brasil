/**
 * Blocos da página de um estado. Cada um aparece no texto de content/estados/<uf>.md
 * pelo marcador `<!-- componente:nome -->` e diz quando o dado não foi coletado.
 */
import Link from "next/link";

import ComposicaoCasa from "@/components/ComposicaoCasa";
import { agruparPorPartido, type MembroCasa } from "@/lib/composicao";
import {
  type CandidaturaEstado,
  type DadosEstado,
  type OrgaoCanais,
  NOME_TIPO_CANAL,
  eleitosDe,
} from "@/lib/estado";
import { formatarData, formatarDataHora } from "@/lib/fontes";
import type { Parlamentar } from "@/lib/tipos";

const TSE_DADOS = "https://dadosabertos.tse.jus.br/dataset/?groups=candidatos";

function SemDados({ oque, url }: { oque: string; url?: string }) {
  return (
    <p className="sem-dados">
      {oque} não pôde ser lido nesta versão do site.
      {url && (
        <>
          {" "}
          Veja direto na <a href={url}>fonte oficial</a>.
        </>
      )}
    </p>
  );
}

/** Os números do estado num relance, logo abaixo da introdução. */
export function ResumoEstado({ dados, bancada }: { dados: DadosEstado | null; bancada: Parlamentar[] }) {
  const chefe = dados?.governo?.chefe;
  const eleicao = dados?.eleicoes.find((e) => e.ano === 2026);
  const eleito = eleitosDe(eleicao, "Governador")[0];
  const deputados = dados?.assembleia?.deputados.length ?? 0;
  const federais = bancada.filter((p) => p.fonte === "camara").length;
  const senadores = bancada.filter((p) => p.fonte === "senado").length;
  return (
    <ul className="resumo-estado">
      <li className="cartao ent-borda ent-executivo">
        <span className="meta">Governa hoje</span>
        <strong>{chefe?.nome ?? "Não coletado"}</strong>
        {chefe && <span>{chefe.cargo.split(".")[0]}</span>}
      </li>
      {eleito && (
        <li className="cartao ent-borda ent-executivo">
          <span className="meta">Eleito para 2027</span>
          <strong>{eleito.nome_urna}</strong>
          <span>{eleito.partido}</span>
        </li>
      )}
      <li className="cartao ent-borda ent-legislativo">
        <span className="meta">Alerj</span>
        <strong>{deputados || 70} deputados estaduais</strong>
        <a href="#a-alerj">Ver por partido</a>
      </li>
      <li className="cartao ent-borda ent-camara">
        <span className="meta">No Congresso</span>
        <strong>
          {federais} {federais === 1 ? "deputado federal" : "deputados federais"} e {senadores}{" "}
          {senadores === 1 ? "senador" : "senadores"}
        </strong>
        <a href="#o-rio-em-brasilia">Ver a bancada</a>
      </li>
    </ul>
  );
}

export function GovernoEstado({ dados }: { dados: DadosEstado | null }) {
  const g = dados?.governo;
  return (
    <div className="governo">
      {g?.chefe && (
        <div className="governo-topo">
          <div className="cartao destaque ent-borda ent-executivo">
            <span className="meta">Governa o estado hoje</span>
            <strong>{g.chefe.url ? <a href={g.chefe.url}>{g.chefe.nome}</a> : g.chefe.nome}</strong>
            <span>{g.chefe.cargo}</span>
          </div>
        </div>
      )}
      {g && g.secretarias.length > 0 ? (
        <>
          <h3>Secretarias do governo ({g.secretarias.length})</h3>
          <ul className="grade-orgaos">
            {g.secretarias.map((s) => (
              <li key={s.nome}>
                <div className="cartao">
                  {s.url ? <a href={s.url}><strong>{s.nome}</strong></a> : <strong>{s.nome}</strong>}
                  {s.titular && <span className="titular">{s.titular.nome}</span>}
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="sem-dados">
          A lista de secretarias e de quem chefia cada uma ainda não entra no site: o{" "}
          <a href="https://www.rj.gov.br/">portal do governo do estado</a> recusa a coleta automática,
          e as nomeações só saem no texto corrido do{" "}
          <a href="http://www.ioerj.com.br/portal/modules/content/index.php?id=21">Diário Oficial</a>.
        </p>
      )}
      {g?.nota && (
        <p className="fonte">
          {g.nota}
          {g.conferidoEm && ` Conferido em ${formatarData(g.conferidoEm)}.`}
        </p>
      )}
    </div>
  );
}

export function Alerj({ dados }: { dados: DadosEstado | null }) {
  const a = dados?.assembleia;
  if (!a || a.deputados.length === 0) {
    return <SemDados oque="A composição da Alerj" url={a?.url ?? "https://www.alerj.rj.gov.br/"} />;
  }
  const membros: MembroCasa[] = a.deputados.map((d) => ({
    chave: d.id,
    nome: d.nome,
    partido: d.partido,
    href: d.url,
    foto: d.foto,
    meta: d.email,
  }));
  return (
    <>
      <ComposicaoCasa id="alerj" titulo="Assembleia Legislativa (Alerj)" unidade={["deputado", "deputados"]} membros={membros} />
      <p className="fonte">
        Cada cartão leva ao perfil oficial do deputado no site da Alerj, com telefone e e-mail do
        gabinete. A Alerj não tem uma API de dados abertos: a lista é lida da página{" "}
        <a href={a.url}>Quem São</a>
        {dados?.coletado_em ? `, coletada em ${formatarDataHora(dados.coletado_em)}` : ""}.
      </p>
      {(a.noticias ?? []).length > 0 && (
        <>
          <h3>O que a Alerj está discutindo</h3>
          <p className="discreto">
            A Alerj não publica a pauta do Plenário em formato aberto. A pauta da semana sai como
            notícia no site da Casa; abaixo, as manchetes mais recentes, com a pauta em destaque.
          </p>
          <ul className="noticias-alerj">
            {[...(a.noticias ?? [])]
              .sort((x, y) => Number(y.pauta) - Number(x.pauta))
              .map((n) => (
                <li key={n.url} className={n.pauta ? "pauta" : undefined}>
                  <span className="meta">
                    {n.pauta ? "Pauta do Plenário · " : ""}
                    {n.data ? formatarData(n.data) : ""}
                  </span>
                  <a href={n.url}>{n.titulo}</a>
                  {n.pauta && n.resumo && <p>{n.resumo}</p>}
                </li>
              ))}
          </ul>
        </>
      )}
      {a.mesa.length > 0 && (
        <>
          <h3>Mesa Diretora</h3>
          <p className="discreto">
            Quem comanda a Casa: o presidente decide o que entra na pauta de votação, e a Mesa
            administra o orçamento da Alerj e indica nomes para o Tribunal de Contas.
          </p>
          <ul className="lista-mesa">
            {a.mesa.map((m) => (
              <li key={m.cargo + m.nome}>
                <span className="meta">{m.cargo}</span>{" "}
                {m.id ? (
                  <a href={`https://www.alerj.rj.gov.br/Deputados/PerfilDeputado/${m.id}`}>{m.nome}</a>
                ) : (
                  m.nome
                )}
                {m.partido && <span className="discreto"> ({m.partido})</span>}
              </li>
            ))}
          </ul>
          <p className="fonte">
            Fonte: <a href={a.url_mesa ?? "https://www.alerj.rj.gov.br/Alerj/MesaDiretora"}>Mesa Diretora no site da Alerj</a>.
          </p>
        </>
      )}
    </>
  );
}

function ListaEleitos({ titulo, eleitos }: { titulo: string; eleitos: CandidaturaEstado[] }) {
  if (eleitos.length === 0) return null;
  const lista = (
    <ul>
      {eleitos.map((c) => (
        <li key={`${c.cargo}-${c.numero}-${c.nome_urna}`}>
          <strong>{c.nome_urna}</strong> <span className="meta">{c.partido}</span>
        </li>
      ))}
    </ul>
  );
  // Listas longas (70 deputados) ficam recolhidas, com a contagem por partido à vista.
  if (eleitos.length <= 6) {
    return (
      <div className="eleitos">
        <h3>
          {titulo} <span className="meta">{eleitos.length}</span>
        </h3>
        {lista}
      </div>
    );
  }
  const porPartido = agruparPorPartido(
    eleitos.map((c) => ({ chave: c.nome_urna, nome: c.nome_urna, partido: c.partido })),
  );
  return (
    <details className="eleitos">
      <summary>
        <strong>{titulo}</strong> <span className="meta">{eleitos.length}</span>
        <span className="eleitos-partidos">
          {porPartido.map((p) => `${p.sigla} ${p.membros.length}`).join(" · ")}
        </span>
      </summary>
      {lista}
    </details>
  );
}

export function EleicaoEstado({ dados }: { dados: DadosEstado | null }) {
  const eleicao = dados?.eleicoes.find((e) => e.ano === 2026);
  if (!eleicao) return <SemDados oque="O resultado da eleição de 2026" url={TSE_DADOS} />;
  const governador = eleitosDe(eleicao, "Governador");
  const vice = eleitosDe(eleicao, "Vice-governador");
  const senado = eleitosDe(eleicao, "Senador");
  const estaduais = eleitosDe(eleicao, "Deputado estadual");
  const federais = eleitosDe(eleicao, "Deputado federal");
  const semResultado = governador.length + senado.length + estaduais.length === 0;
  return (
    <>
      {semResultado ? (
        <p className="sem-dados">O TSE ainda não publicou os eleitos nos dados abertos desta eleição.</p>
      ) : (
        <>
          <div className="eleitos-topo">
            {governador.map((g) => (
              <div key={g.nome_urna} className="cartao destaque ent-borda ent-executivo">
                <span className="meta">Governador eleito</span>
                <strong>{g.nome_urna}</strong>
                <span>
                  {g.partido}
                  {vice[0] ? ` · vice: ${vice[0].nome_urna}` : ""}
                </span>
              </div>
            ))}
          </div>
          <div className="grade-eleitos">
            <ListaEleitos titulo="Senadores eleitos" eleitos={senado} />
            <ListaEleitos titulo="Deputados estaduais eleitos (Alerj)" eleitos={estaduais} />
            <ListaEleitos titulo="Deputados federais eleitos" eleitos={federais} />
          </div>
        </>
      )}
      <p className="fonte">
        Fonte: <a href={TSE_DADOS}>dados abertos do TSE</a> (candidaturas de {eleicao.ano} no RJ)
        {dados?.coletado_em ? `, coletados em ${formatarDataHora(dados.coletado_em)}` : ""}. Os
        nomes são os de urna.
      </p>
    </>
  );
}

/**
 * A bancada do estado no Congresso. A lista completa já existe nas páginas da Câmara e
 * do Senado, filtradas pelo estado; aqui ficam só os números e o caminho até lá.
 */
export function BancadaFederal({ bancada, uf }: { bancada: Parlamentar[]; uf: string }) {
  if (bancada.length === 0) return <SemDados oque="A bancada do estado no Congresso" />;
  const casas = [
    { casa: "camara", nome: "Câmara dos Deputados", unidade: ["deputado federal", "deputados federais"] },
    { casa: "senado", nome: "Senado Federal", unidade: ["senador", "senadores"] },
  ] as const;
  return (
    <>
      <div className="portas-mapa bancada-portas">
        {casas.map(({ casa, nome, unidade }) => {
          const membros = bancada.filter((p) => p.fonte === casa);
          const partidos = agruparPorPartido(
            membros.map((p) => ({ chave: p.slugSite, nome: p.nome_publico, partido: p.partido })),
          );
          return (
            <Link key={casa} href={`/mapa/${casa}/?uf=${uf}`} className="porta" data-ent={casa}>
              <span className="porta-rotulo">{nome}</span>
              <p className="porta-numero">
                <strong>{membros.length}</strong> {membros.length === 1 ? unidade[0] : unidade[1]} ({uf})
              </p>
              <p className="discreto">
                {partidos
                  .slice(0, 3)
                  .map((g) => `${g.sigla} (${g.membros.length})`)
                  .join(", ")}
                {partidos.length > 3 && " e outros"}.
              </p>
              <span className="porta-ir">Ver quem são →</span>
            </Link>
          );
        })}
      </div>
      <p className="fonte">Fonte: Câmara dos Deputados e Senado Federal, dados abertos.</p>
    </>
  );
}

export function CanaisEstado({ orgaos }: { orgaos: OrgaoCanais[] }) {
  if (orgaos.length === 0) return null;
  return (
    <ul className="canais-estado">
      {orgaos.map((o) => (
        <li key={o.orgao} className={`cartao ent-borda ent-${o.classe}`}>
          <h3>{o.orgao}</h3>
          <p>{o.descricao}</p>
          <ul>
            {o.canais.map((c) => (
              <li key={c.url}>
                <span className={`tipo-canal tipo-${c.tipo}`}>{NOME_TIPO_CANAL[c.tipo]}</span>
                <a href={c.url}>{c.nome}</a>
                {c.descricao && <span className="discreto"> {c.descricao}</span>}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/**
 * Ponte para um texto geral de Como funciona (content/aprenda/<slug>.md). Enquanto a
 * página não existir, o bloco não aparece.
 */
export function PonteAprenda({ pagina }: { pagina: { slug: string; titulo: string; resumo: string } | undefined }) {
  if (!pagina) return null;
  return (
    <Link href={`/aprenda/${pagina.slug}/`} className="cartao ponte-aprenda">
      <span className="meta">Como funciona</span>
      <strong>{pagina.titulo}</strong>
      <p>{pagina.resumo}</p>
    </Link>
  );
}

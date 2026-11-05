import { formatarData, formatarDataHora } from "@/lib/fontes";
import {
  type BaseExecutivo,
  type PessoaChefia,
  agruparPorArea,
  nomeCurto,
  semMinistro,
} from "@/lib/executivo";
import type { OrgaoExecutivo, TitularExecutivo } from "@/lib/tipos";

const SIORG = "https://www.gov.br/gestao/pt-br/assuntos/estruturas-organizacionais/Sistema-siorg";
const CF = "https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm";

function origem(t: TitularExecutivo): string {
  if (t.fonte === "planalto") return "Lista oficial de ministros do Planalto";
  if (t.fonte === "conferido")
    return `Lista oficial do Planalto, conferida à mão${t.data ? ` em ${formatarData(t.data)}` : ""}`;
  return `${t.cargo}, conforme a página oficial do órgão`;
}

function Cartao({ orgao }: { orgao: OrgaoExecutivo }) {
  const t = orgao.titular;
  return (
    <div className="cartao">
      <span className="meta">{orgao.sigla}</span>
      <strong>{nomeCurto(orgao.nome)}</strong>
      {t ? (
        <a className="titular" href={t.url} title={origem(t)}>
          {t.nome}
        </a>
      ) : semMinistro(orgao) ? (
        <span className="discreto">Assessoria direta, sem ministro</span>
      ) : (
        <span className="discreto">Nome não encontrado nas fontes</span>
      )}
      {orgao.site ? (
        <a className="site-orgao" href={orgao.site}>
          Site oficial ↗
        </a>
      ) : null}
    </div>
  );
}

function Pessoa({ p, papel }: { p: PessoaChefia; papel: string }) {
  return (
    <a className="cartao chefe" href={p.url}>
      <span className="meta">{papel}</span>
      <strong>{p.nome}</strong>
      <span className="discreto">
        {p.partido ? `${p.partido} · ` : ""}
        {p.desde ? `no cargo desde ${formatarData(p.desde)}` : p.cargo}
      </span>
    </a>
  );
}

export default function GovernoFederal({ base }: { base: BaseExecutivo }) {
  const { chefia } = base;
  const areas = agruparPorArea(base.ministerios);
  return (
    <div className="governo">
      {chefia ? (
        <section aria-labelledby="quem-governa">
          <h2 id="quem-governa">Quem governa</h2>
          <div className="governo-topo">
            <Pessoa p={chefia.presidente} papel="Presidente da República" />
            <Pessoa p={chefia.vice} papel="Vice-presidente" />
          </div>
          {chefia.eleicao ? (
            <p className="nota-site">
              <strong>Eleição de 2026.</strong> {chefia.eleicao.texto}{" "}
              <a href={chefia.eleicao.url}>Resultado no TSE</a>.
            </p>
          ) : null}
        </section>
      ) : null}

      <section aria-labelledby="como-funciona">
        <h2 id="como-funciona">Como o Executivo funciona</h2>
        <ul className="lista-explica">
          <li>
            <strong>O presidente é chefe de Estado e de governo.</strong> Representa o país e
            comanda a administração federal, com a ajuda dos ministros (art. 76 da{" "}
            <a href={CF}>Constituição</a>).
          </li>
          <li>
            <strong>Ministros são escolhidos pelo presidente.</strong> Ele nomeia e demite quando
            quiser, sem votação no Congresso (art. 84, I, e art. 87). Por isso a lista muda ao
            longo do mandato.
          </li>
          <li>
            <strong>O vice substitui o presidente</strong> em viagens e impedimentos, e o sucede
            se o cargo ficar vago (art. 79).
          </li>
          <li>
            <strong>O Executivo também participa das leis.</strong> O presidente sanciona ou veta
            o que o Congresso aprova, edita medidas provisórias, que valem na hora mas precisam
            ser confirmadas pelo Congresso, e envia a proposta de orçamento (arts. 62, 66 e 84).
          </li>
        </ul>
      </section>

      {!base.presidencia ? (
        <p className="discreto">A estrutura do governo federal ainda não foi coletada nesta versão do site.</p>
      ) : (
        <>
          <section aria-labelledby="presidencia">
            <h2 id="presidencia">Órgãos ligados à Presidência ({base.orgaosPresidencia.length})</h2>
            <p className="discreto">
              Funcionam dentro do Palácio do Planalto ou respondem direto ao presidente: coordenam o
              governo, negociam com o Congresso, cuidam da comunicação, da defesa jurídica e do
              controle interno.
            </p>
            <ul className="grade-orgaos">
              {base.orgaosPresidencia.map((o) => (
                <li key={o.codigo}>
                  <Cartao orgao={o} />
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="ministerios">
            <h2 id="ministerios">Ministérios ({base.ministerios.length}), por área</h2>
            <nav className="indice" aria-label="Áreas">
              {areas.map((a, i) => (
                <span key={a.id}>
                  {i ? " · " : ""}
                  <a href={`#area-${a.id}`}>{a.nome}</a>
                </span>
              ))}
            </nav>
            {areas.map((a) => (
              <div key={a.id} className="area-governo">
                <h3 id={`area-${a.id}`}>{a.nome}</h3>
                {a.descricao ? <p className="discreto">{a.descricao}</p> : null}
                <ul className="grade-orgaos">
                  {a.ministerios.map((o) => (
                    <li key={o.codigo}>
                      <Cartao orgao={o} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        </>
      )}

      <p className="fonte">
        Estrutura do <a href={SIORG}>SIORG</a>, o cadastro oficial de órgãos do governo federal
        {base.coletadoEm ? `, coletada em ${formatarDataHora(base.coletadoEm)}` : ""}. Os nomes dos
        ministros vêm da{" "}
        <a href={chefia?.ministros?.url ?? "https://www.gov.br/planalto/pt-br/conheca-a-presidencia/ministros-e-ministras"}>
          lista oficial do Planalto
        </a>
        ; quando a coleta não consegue lê-la, vêm da página de cada ministério ou de uma cópia da
        lista conferida à mão
        {chefia ? ` em ${formatarData(chefia.conferido_em)}` : ""}. Passe o mouse sobre um nome para
        ver de onde ele veio. Presidente, vice e resultado da eleição foram conferidos nas páginas do
        Planalto e do TSE.
      </p>
    </div>
  );
}

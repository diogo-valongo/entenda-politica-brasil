import { formatarDataHora } from "@/lib/fontes";
import { type BaseExecutivo, nomeCurto } from "@/lib/executivo";
import type { OrgaoExecutivo } from "@/lib/tipos";

const SIORG = "https://www.gov.br/gestao/pt-br/assuntos/estruturas-organizacionais/Sistema-siorg";

function Cartao({ orgao, nome }: { orgao: OrgaoExecutivo; nome: string }) {
  const t = orgao.titular;
  return (
    <div className="cartao">
      <a className="meta" href={orgao.url} title="Registro do órgão no SIORG">
        {orgao.sigla}
      </a>
      <strong>{nome}</strong>
      {t ? (
        <a className="titular" href={t.url} title={`${t.cargo}, conforme a página oficial do órgão`}>
          {t.nome}
        </a>
      ) : null}
    </div>
  );
}

export default function GovernoFederal({ base }: { base: BaseExecutivo }) {
  if (!base.presidencia) {
    return <p className="discreto">A estrutura do governo federal ainda não foi coletada nesta versão do site.</p>;
  }
  return (
    <div className="governo">
      <div className="governo-topo">
        <a className="cartao destaque" href={base.presidencia.url}>
          <span className="meta">{base.presidencia.sigla}</span>
          <strong>{base.presidencia.nome}</strong>
        </a>
      </div>

      <h3>Órgãos ligados à Presidência</h3>
      <ul className="grade-orgaos">
        {base.orgaosPresidencia.map((o) => (
          <li key={o.codigo}>
            <Cartao orgao={o} nome={nomeCurto(o.nome)} />
          </li>
        ))}
      </ul>

      <h3>Ministérios ({base.ministerios.length})</h3>
      <ul className="grade-orgaos">
        {base.ministerios.map((o) => (
          <li key={o.codigo}>
            <Cartao orgao={o} nome={nomeCurto(o.nome)} />
          </li>
        ))}
      </ul>

      <p className="fonte">
        Estrutura do <a href={SIORG}>SIORG</a>, o cadastro oficial de órgãos do governo federal
        {base.coletadoEm ? `, coletada em ${formatarDataHora(base.coletadoEm)}` : ""}. Cada cartão
        traz a sigla com o registro do órgão na API do SIORG (em formato de dados). O nome de quem
        chefia cada órgão foi lido da página oficial dele no gov.br e leva a essa página. Não existe
        um cadastro aberto de ocupantes de cargos; quando a página não traz o nome de forma legível,
        o cartão fica sem ele.
      </p>
    </div>
  );
}

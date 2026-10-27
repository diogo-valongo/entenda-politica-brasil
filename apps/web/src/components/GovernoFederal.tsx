import { formatarDataHora } from "@/lib/fontes";
import { type BaseExecutivo, nomeCurto } from "@/lib/executivo";

const SIORG = "https://www.gov.br/gestao/pt-br/assuntos/estruturas-organizacionais/Sistema-siorg";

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
            <a className="cartao" href={o.url}>
              <span className="meta">{o.sigla}</span>
              <strong>{nomeCurto(o.nome)}</strong>
            </a>
          </li>
        ))}
      </ul>

      <h3>Ministérios ({base.ministerios.length})</h3>
      <ul className="grade-orgaos">
        {base.ministerios.map((o) => (
          <li key={o.codigo}>
            <a className="cartao" href={o.url}>
              <span className="meta">{o.sigla}</span>
              <strong>{nomeCurto(o.nome)}</strong>
            </a>
          </li>
        ))}
      </ul>

      <p className="fonte">
        Estrutura do <a href={SIORG}>SIORG</a>, o cadastro oficial de órgãos do governo federal
        {base.coletadoEm ? `, coletada em ${formatarDataHora(base.coletadoEm)}` : ""}. Cada cartão
        leva ao registro do órgão na API do SIORG (em formato de dados). Os nomes de quem chefia cada
        órgão entram na próxima etapa.
      </p>
    </div>
  );
}

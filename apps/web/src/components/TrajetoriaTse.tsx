import { formatarDataHora, formatarReal } from "@/lib/fontes";
import { FONTES_TSE, anosNaPolitica, evolucaoBens, rotuloResultado, sancaoVigente } from "@/lib/tse";
import type { ResumoTse } from "@/lib/tipos";

function FonteTse({ coletadoEm }: { coletadoEm: string | null }) {
  return (
    <p className="fonte">
      Candidaturas desde 1994, como registradas no TSE: cada linha é um pedido de registro para
      uma eleição, inclusive as que não deram em vitória. O TSE identifica cada pessoa pelo CPF; o
      dos deputados vem da Câmara e o dos senadores, da candidatura com o mesmo nome civil e
      estado. Fonte: <a href={FONTES_TSE.candidaturas.url}>{FONTES_TSE.candidaturas.nome}</a>
      {coletadoEm ? `, coletado em ${formatarDataHora(coletadoEm)}` : ""}.
    </p>
  );
}

export function Trajetoria({ resumo, coletadoEm }: { resumo: ResumoTse | null; coletadoEm: string | null }) {
  if (!resumo) {
    return (
      <>
        <p className="discreto">
          {coletadoEm
            ? "Não foi possível ligar este parlamentar às candidaturas do TSE com segurança."
            : "Os dados do TSE não foram coletados nesta versão do site."}
        </p>
        <FonteTse coletadoEm={coletadoEm} />
      </>
    );
  }
  const anos = anosNaPolitica(resumo);
  return (
    <>
      <dl className="dados">
        <div>
          <dt>Primeira candidatura</dt>
          <dd>
            {resumo.primeira_candidatura}
            {resumo.primeira_candidatura <= 1994 && " ou antes"}{" "}
            <span className="meta">· há {anos} anos</span>
          </dd>
        </div>
        <div>
          <dt>Primeira vitória</dt>
          <dd>{resumo.primeira_vitoria ?? "Nenhuma registrada"}</dd>
        </div>
        <div>
          <dt>Eleições disputadas</dt>
          <dd>
            {resumo.candidaturas.length} <span className="meta">· {resumo.vitorias} com vitória</span>
          </dd>
        </div>
        {resumo.ocupacao && (
          <div>
            <dt>Ocupação declarada</dt>
            <dd>{resumo.ocupacao}</dd>
          </div>
        )}
        {resumo.instrucao && (
          <div>
            <dt>Escolaridade declarada</dt>
            <dd>{resumo.instrucao}</dd>
          </div>
        )}
      </dl>
      <div className="rolagem">
        <table className="tabela">
          <thead>
            <tr>
              <th>Ano</th>
              <th>Cargo</th>
              <th>Partido</th>
              <th>Resultado</th>
            </tr>
          </thead>
          <tbody>
            {resumo.candidaturas.map((c) => (
              <tr key={`${c.ano}-${c.cargo}`}>
                <td>{c.ano}</td>
                <td>
                  {c.cargo}
                  <span className="meta"> {c.municipio ? `${c.municipio} (${c.uf})` : c.uf}</span>
                </td>
                <td>{c.partido ?? "—"}</td>
                <td>
                  {c.eleito ? <strong>{rotuloResultado(c.resultado, c.eleito)}</strong> : rotuloResultado(c.resultado, c.eleito)}
                  {c.situacao && !/^(apto|deferido)/i.test(c.situacao) && (
                    <span className="meta"> registro: {c.situacao.toLowerCase()}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <FonteTse coletadoEm={coletadoEm} />
    </>
  );
}

export function Bens({ resumo }: { resumo: ResumoTse | null }) {
  const bens = resumo?.bens;
  if (!bens) {
    return <p className="discreto">Nenhuma declaração de bens encontrada nas candidaturas desde 2006.</p>;
  }
  const evolucao = evolucaoBens(bens);
  const anos = Object.keys(bens.por_ano).sort().reverse();
  return (
    <>
      <dl className="dados">
        <div>
          <dt>Declarado em {bens.ultimo_ano}</dt>
          <dd>{formatarReal(bens.por_ano[String(bens.ultimo_ano)])}</dd>
        </div>
        {evolucao && (
          <div>
            <dt>Primeira declaração, em {evolucao.de}</dt>
            <dd>{formatarReal(evolucao.inicial)}</dd>
          </div>
        )}
      </dl>
      {anos.length > 1 && (
        <>
          <h3>Total declarado em cada eleição</h3>
          <div className="rolagem">
            <table className="tabela">
              <tbody>
                {anos.map((a) => (
                  <tr key={a}>
                    <td>{a}</td>
                    <td className="num">{formatarReal(bens.por_ano[a])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <h3>
        Bens declarados em {bens.ultimo_ano}
        {bens.itens_total > bens.itens.length && (
          <span className="meta"> os {bens.itens.length} maiores de {bens.itens_total}</span>
        )}
      </h3>
      <div className="rolagem">
        <table className="tabela">
          <tbody>
            {bens.itens.map((b, i) => (
              <tr key={i}>
                <td>
                  {b.tipo}
                  {b.descricao && b.descricao !== b.tipo && <span className="meta"> {b.descricao}</span>}
                </td>
                <td className="num">{formatarReal(b.valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="fonte">
        Valores informados pelo próprio candidato ao registrar a candidatura, em reais da época, sem
        correção pela inflação. Imóveis costumam ser declarados pelo valor de compra, não pelo de
        mercado, e o TSE não confere os números. Fonte:{" "}
        <a href={FONTES_TSE.candidaturas.url}>{FONTES_TSE.candidaturas.nome}</a>.
      </p>
    </>
  );
}

export function Sancoes({ resumo, coletadas }: { resumo: ResumoTse | null; coletadas: boolean }) {
  const fonte = (
    <p className="fonte">
      O CEIS lista quem está impedido de contratar com o poder público ou foi condenado por
      improbidade; o CNEP, punições pela Lei Anticorrupção. A busca é pelo CPF, então vale só para
      a própria pessoa: empresas ligadas a ela não entram. Fonte:{" "}
      <a href={FONTES_TSE.sancoes.url}>{FONTES_TSE.sancoes.nome}</a>.
    </p>
  );
  if (!resumo || !coletadas || resumo.sancoes === undefined) {
    return (
      <>
        <p className="discreto">
          {resumo ? "Os cadastros de sanções não puderam ser consultados nesta coleta." : "Sem CPF para consultar os cadastros de sanções."}
        </p>
        {fonte}
      </>
    );
  }
  if (resumo.sancoes.length === 0) {
    return (
      <>
        <p className="discreto">Nenhum registro no CEIS nem no CNEP com o CPF deste parlamentar.</p>
        {fonte}
      </>
    );
  }
  return (
    <>
      <div className="rolagem">
        <table className="tabela">
          <thead>
            <tr>
              <th>Cadastro</th>
              <th>Sanção</th>
              <th>Período</th>
            </tr>
          </thead>
          <tbody>
            {resumo.sancoes.map((s, i) => (
              <tr key={i}>
                <td>{s.cadastro}</td>
                <td>
                  {s.tipo}
                  <span className="meta">
                    {" "}
                    {s.orgao}
                    {s.uf_orgao ? ` (${s.uf_orgao})` : ""}
                    {s.processo ? ` · processo ${s.processo}` : ""}
                    {s.multa ? ` · multa de ${formatarReal(s.multa)}` : ""}
                  </span>
                </td>
                <td>
                  {s.inicio ?? "?"} a {s.fim ?? "sem data final"}
                  {sancaoVigente(s) && <strong> · em vigor</strong>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {fonte}
    </>
  );
}

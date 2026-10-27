import Link from "next/link";

import { FONTE_EMENDAS, percentualPago, tipoCurto } from "@/lib/emendas";
import { formatarDataHora, formatarReal } from "@/lib/fontes";
import type { ResumoEmendas } from "@/lib/tipos";

const pct = (v: { empenhado: number; pago: number }) => {
  const p = percentualPago(v);
  return p === null ? "" : `${p}%`;
};

export default function EmendasParlamentar({
  resumo,
  coletadoEm,
}: {
  resumo: ResumoEmendas | null;
  coletadoEm: string | null;
}) {
  const fonte = (
    <p className="fonte">
      Emendas são indicações do parlamentar para o uso de parte do Orçamento federal. Empenhado é o
      valor reservado para a emenda; pago é o que já saiu do caixa. Aqui entram só as emendas
      individuais, em que o autor é a própria pessoa: as de bancada, de comissão e as antigas
      emendas de relator não identificam quem indicou (veja{" "}
      <Link href="/aprenda/transparencia-prejudicada/">por que a transparência é prejudicada</Link>
      ). O arquivo identifica o autor só pelo nome; quando dois parlamentares têm o mesmo nome, as
      emendas ficam de fora. Fonte: <a href={FONTE_EMENDAS.url}>{FONTE_EMENDAS.nome}</a>
      {coletadoEm ? `, coletado em ${formatarDataHora(coletadoEm)}` : ""}.
    </p>
  );
  if (!resumo) {
    return (
      <>
        <p className="discreto">Nenhuma emenda individual encontrada com o nome deste parlamentar.</p>
        {fonte}
      </>
    );
  }
  const anos = Object.keys(resumo.por_ano).sort().reverse();
  return (
    <div className="gastos">
      <dl className="dados">
        <div>
          <dt>Emendas</dt>
          <dd>{resumo.emendas}</dd>
        </div>
        <div>
          <dt>Empenhado desde {anos[anos.length - 1]}</dt>
          <dd>{formatarReal(resumo.empenhado)}</dd>
        </div>
        <div>
          <dt>Pago</dt>
          <dd>
            {formatarReal(resumo.pago)} <span className="meta">{pct(resumo)} do empenhado</span>
          </dd>
        </div>
      </dl>

      <h3>Por ano</h3>
      <div className="rolagem">
        <table className="tabela">
          <thead>
            <tr>
              <th>Ano</th>
              <th className="num">Empenhado</th>
              <th className="num">Pago</th>
              <th className="num">% pago</th>
            </tr>
          </thead>
          <tbody>
            {anos.map((a) => (
              <tr key={a}>
                <td>{a}</td>
                <td className="num">{formatarReal(resumo.por_ano[a].empenhado)}</td>
                <td className="num">{formatarReal(resumo.por_ano[a].pago)}</td>
                <td className="num">{pct(resumo.por_ano[a])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Por forma de repasse</h3>
      <div className="rolagem">
        <table className="tabela">
          <tbody>
            {resumo.por_tipo.map((t) => (
              <tr key={t.tipo}>
                <td>{tipoCurto(t.tipo)}</td>
                <td className="num">{formatarReal(t.empenhado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="discreto">
        Transferências especiais (as &quot;emendas Pix&quot;) vão direto para o caixa de estados e
        municípios, sem projeto definido na origem.
      </p>

      <h3>Por área</h3>
      <div className="rolagem">
        <table className="tabela">
          <tbody>
            {resumo.por_funcao.map((f) => (
              <tr key={f.funcao}>
                <td>{f.funcao}</td>
                <td className="num">{formatarReal(f.empenhado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Principais destinos</h3>
      <div className="rolagem">
        <table className="tabela">
          <tbody>
            {resumo.localidades.map((l) => (
              <tr key={l.localidade}>
                <td>{l.localidade}</td>
                <td className="num">{formatarReal(l.empenhado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Maiores emendas</h3>
      <div className="rolagem">
        <table className="tabela">
          <thead>
            <tr>
              <th>Ano</th>
              <th>Destino e área</th>
              <th className="num">Empenhado</th>
              <th className="num">Pago</th>
            </tr>
          </thead>
          <tbody>
            {resumo.maiores.map((e, i) => (
              <tr key={e.codigo ?? i}>
                <td>{e.ano}</td>
                <td>
                  {e.url ? <a href={e.url}>{e.localidade}</a> : e.localidade}
                  <span className="meta"> {e.funcao}</span>
                </td>
                <td className="num">{formatarReal(e.empenhado)}</td>
                <td className="num">{formatarReal(e.pago)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {fonte}
    </div>
  );
}

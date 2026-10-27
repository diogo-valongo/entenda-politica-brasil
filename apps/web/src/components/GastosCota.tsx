import { barrasMensais, FONTE_COTA } from "@/lib/despesas";
import { formatarReal } from "@/lib/fontes";
import type { Casa, ResumoDespesas } from "@/lib/tipos";

const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const rotuloMes = (m: string) => `${MES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;
const data = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");

interface Props {
  casa: Casa;
  resumo: ResumoDespesas | null;
  medianas: Record<string, number>;
  anos: number[];
}

export default function GastosCota({ casa, resumo, medianas, anos }: Props) {
  const fonte = FONTE_COTA[casa];
  if (!resumo) {
    return (
      <p className="discreto">
        Nenhuma despesa da cota registrada {anos.length ? `entre ${anos[0]} e ${anos[anos.length - 1]}` : "no período coletado"}.
      </p>
    );
  }
  const barras = barrasMensais(resumo.por_mes);
  const anosComGasto = Object.keys(resumo.por_ano).sort();
  const anoAtual = String(new Date().getFullYear());
  const ultimoCompleto = [...anosComGasto].reverse().find((a) => a !== anoAtual);

  return (
    <div className="gastos">
      <dl className="dados">
        <div>
          <dt>Total desde {anosComGasto[0]}</dt>
          <dd>{formatarReal(resumo.total)}</dd>
        </div>
        {anosComGasto.map((a) => (
          <div key={a}>
            <dt>
              {a}
              {a === anoAtual ? " (até agora)" : ""}
            </dt>
            <dd>
              {formatarReal(resumo.por_ano[a])}
              {medianas[a] !== undefined && a === ultimoCompleto && (
                <span className="meta"> mediana da Casa: {formatarReal(medianas[a])}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>

      <h3>Gasto por mês</h3>
      <div className="barras" role="img" aria-label="Gasto mensal da cota; os valores estão na tabela abaixo">
        {barras.map((b) => (
          <div key={b.mes} className="barra" title={`${rotuloMes(b.mes)}: ${formatarReal(b.valor)}`}>
            <span style={{ height: `${Math.max(b.fracao * 100, b.valor > 0 ? 1 : 0)}%` }} />
          </div>
        ))}
      </div>
      <div className="barras-eixo">
        <span>{barras.length ? rotuloMes(barras[0].mes) : ""}</span>
        <span>{barras.length ? rotuloMes(barras[barras.length - 1].mes) : ""}</span>
      </div>
      <details>
        <summary>Ver valores mês a mês</summary>
        <div className="rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th>Mês</th>
                <th className="num">Valor</th>
              </tr>
            </thead>
            <tbody>
              {[...barras].reverse().map((b) => (
                <tr key={b.mes}>
                  <td>{rotuloMes(b.mes)}</td>
                  <td>{formatarReal(b.valor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <h3>Por tipo de despesa</h3>
      <div className="rolagem">
        <table className="tabela">
          <tbody>
            {resumo.por_tipo.map((t) => (
              <tr key={t.tipo}>
                <td>{t.tipo}</td>
                <td className="num">{formatarReal(t.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Maiores fornecedores</h3>
      <div className="rolagem">
        <table className="tabela">
          <thead>
            <tr>
              <th>Fornecedor</th>
              <th>CNPJ/CPF</th>
              <th className="num">Notas</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {resumo.fornecedores.map((f) => (
              <tr key={f.cnpj_cpf || f.nome}>
                <td>{f.nome}</td>
                <td className="meta">{f.cnpj_cpf}</td>
                <td className="num">{f.notas}</td>
                <td className="num">{formatarReal(f.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Maiores notas</h3>
      <div className="rolagem">
        <table className="tabela">
          <thead>
            <tr>
              <th>Data</th>
              <th>Fornecedor e tipo</th>
              <th className="num">Valor</th>
            </tr>
          </thead>
          <tbody>
            {resumo.maiores.map((n, i) => (
              <tr key={i}>
                <td>{data(n.data)}</td>
                <td>
                  {n.url ? <a href={n.url}>{n.fornecedor}</a> : n.fornecedor}
                  <span className="meta"> {n.tipo}</span>
                </td>
                <td className="num">{formatarReal(n.valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="fonte">
        A cota reembolsa despesas do mandato (passagens, escritório, divulgação, combustível) e não
        é salário. Os valores são os reembolsados, já descontadas glosas.
        {casa === "camara"
          ? " Cada nota da Câmara tem link para o documento digitalizado."
          : " O Senado não publica a imagem de cada nota nos dados abertos."}{" "}
        Fonte: <a href={fonte.url}>{fonte.nome}</a>.
      </p>
    </div>
  );
}

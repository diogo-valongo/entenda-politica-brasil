import { MOTIVOS, TRAVAS } from "@/lib/transparencia";

/** Quadro do topo da página de transparência: os sete motivos numa olhada, com atalho para cada um. */
export default function MotivosTransparencia() {
  return (
    <nav className="motivos" aria-label="Os sete motivos numa olhada">
      <span className="legenda-titulo">Os sete motivos numa olhada</span>
      <ol>
        {MOTIVOS.map((m, i) => (
          <li key={m.id}>
            <a href={`#${m.id}`} className="motivo">
              <span className="motivo-num">{i + 1}</span>
              <span className="motivo-trava">{TRAVAS[m.trava]}</span>
              <strong>{m.titulo}</strong>
              <span className="motivo-problema">{m.problema}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

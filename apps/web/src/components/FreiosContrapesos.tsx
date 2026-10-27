"use client";

import { useState } from "react";

type Poder = "legislativo" | "executivo" | "judiciario";

interface Controle {
  id: string;
  de: Poder;
  para: Poder;
  titulo: string;
  texto: string;
}

const NOMES: Record<Poder, string> = { legislativo: "Legislativo", executivo: "Executivo", judiciario: "Judiciário" };

const CONTROLES: Controle[] = [
  {
    id: "veto",
    de: "executivo",
    para: "legislativo",
    titulo: "Veto",
    texto: "O presidente pode vetar, no todo ou em parte, uma lei aprovada pelo Congresso.",
  },
  {
    id: "mp",
    de: "executivo",
    para: "legislativo",
    titulo: "Medida provisória",
    texto: "O presidente pode editar medidas provisórias, que valem como lei na hora e passam a ocupar a pauta do Congresso.",
  },
  {
    id: "derrubada",
    de: "legislativo",
    para: "executivo",
    titulo: "Derrubada do veto",
    texto: "O Congresso pode derrubar um veto com a maioria absoluta: 257 deputados e 41 senadores.",
  },
  {
    id: "impeachment",
    de: "legislativo",
    para: "executivo",
    titulo: "Impeachment",
    texto: "A Câmara autoriza o processo por dois terços dos votos (342 deputados) e o Senado julga. Para afastar o presidente de vez, são precisos dois terços dos senadores (54).",
  },
  {
    id: "fiscalizacao",
    de: "legislativo",
    para: "executivo",
    titulo: "CPIs, convocações e contas",
    texto: "O Congresso cria CPIs, convoca ministros para dar explicações e julga as contas do presidente todo ano, com o parecer do TCU.",
  },
  {
    id: "inconstitucional",
    de: "judiciario",
    para: "legislativo",
    titulo: "Lei inconstitucional",
    texto: "O STF pode declarar uma lei inconstitucional e anulá-la, mesmo que tenha sido aprovada pelo Congresso e sancionada.",
  },
  {
    id: "atos",
    de: "judiciario",
    para: "executivo",
    titulo: "Anular atos do governo",
    texto: "Os tribunais podem suspender decretos, nomeações e outros atos do governo que desrespeitem a lei ou a Constituição.",
  },
  {
    id: "sabatina",
    de: "legislativo",
    para: "judiciario",
    titulo: "Sabatina e julgamento",
    texto: "O Senado aprova ou rejeita os nomes indicados para o STF e os tribunais superiores. Também é o Senado que julga ministros do STF por crime de responsabilidade.",
  },
  {
    id: "indicacao",
    de: "executivo",
    para: "judiciario",
    titulo: "Indicação de ministros",
    texto: "O presidente escolhe quem indicar para o STF e os tribunais superiores. Uma vez aprovados, os ministros ficam no cargo até os 75 anos e não podem ser demitidos por ele.",
  },
];

const POS: Record<Poder, { x: number; y: number }> = {
  legislativo: { x: 170, y: 44 },
  executivo: { x: 58, y: 222 },
  judiciario: { x: 282, y: 222 },
};

/** Curva de A para B. A e B → A curvam para lados opostos, então as duas setas não se cruzam. */
function caminho(de: Poder, para: Poder): string {
  const a = POS[de];
  const b = POS[para];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const [ux, uy] = [dx / d, dy / d];
  const r = 46;
  const [x1, y1] = [a.x + ux * r, a.y + uy * r];
  const [x2, y2] = [b.x - ux * r, b.y - uy * r];
  const [cx, cy] = [(x1 + x2) / 2 - uy * 26, (y1 + y2) / 2 + ux * 26];
  return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
}

const PARES = [...new Set(CONTROLES.map((c) => `${c.de}>${c.para}`))].map((p) => p.split(">") as [Poder, Poder]);

/** Como cada poder controla os outros, num triângulo com setas que acendem conforme a escolha. */
export default function FreiosContrapesos() {
  const [atual, setAtual] = useState(CONTROLES[0].id);
  const controle = CONTROLES.find((c) => c.id === atual) ?? CONTROLES[0];

  return (
    <figure className="freios">
      <svg viewBox="0 0 340 270" className="freios-svg" aria-hidden>
        <defs>
          {(Object.keys(NOMES) as Poder[]).map((p) => (
            <marker key={p} id={`seta-${p}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" style={{ fill: `var(--ent-${p})` }} />
            </marker>
          ))}
        </defs>
        {PARES.map(([de, para]) => {
          const ativo = controle.de === de && controle.para === para;
          return (
            <path
              key={`${de}-${para}`}
              d={caminho(de, para)}
              className={ativo ? "freios-seta ativa" : "freios-seta"}
              style={{ stroke: ativo ? `var(--ent-${de})` : undefined }}
              markerEnd={ativo ? `url(#seta-${de})` : undefined}
            />
          );
        })}
        {(Object.keys(NOMES) as Poder[]).map((p) => {
          const envolvido = controle.de === p || controle.para === p;
          return (
            <g key={p} className={envolvido ? "freios-no ativo" : "freios-no"}>
              <circle cx={POS[p].x} cy={POS[p].y} r={40} style={{ fill: `var(--ent-${p}-soft)`, stroke: `var(--ent-${p})` }} />
              <text x={POS[p].x} y={POS[p].y + 5} textAnchor="middle" style={{ fill: `var(--ent-${p})` }}>
                {NOMES[p]}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="freios-lista">
        <ul>
          {CONTROLES.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className={`freios-botao ent-borda ent-${c.de}`}
                aria-pressed={c.id === atual}
                onClick={() => setAtual(c.id)}
              >
                <strong>{c.titulo}</strong>
                <small>
                  {NOMES[c.de]} → {NOMES[c.para]}
                </small>
              </button>
            </li>
          ))}
        </ul>
        <p className={`freios-texto ent-borda ent-${controle.de}`} aria-live="polite">
          <strong>{controle.titulo}.</strong> {controle.texto}
        </p>
      </div>
    </figure>
  );
}

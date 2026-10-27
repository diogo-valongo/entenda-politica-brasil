import { CLASSES, type ClasseEntidade } from "@/lib/entidades";

/** Legenda das cores de entidade usadas numa página. */
export default function LegendaCores({ classes, titulo = "Cores nesta página" }: { classes: ClasseEntidade[]; titulo?: string }) {
  if (classes.length === 0) return null;
  return (
    <aside className="legenda" aria-label={titulo}>
      <span className="legenda-titulo">{titulo}</span>
      <ul>
        {classes.map((c) => (
          <li key={c}>
            <span className={`ent ent-${c}`}>{CLASSES[c].nome}</span>
            <span className="legenda-desc">{CLASSES[c].descricao}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

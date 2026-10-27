import type { Metadata } from "next";

import ListaProjetos, { type ItemProjeto } from "@/components/ListaProjetos";
import { formatarDataHora } from "@/lib/fontes";
import { carregarProjetos, rotulo, slugProposicao, statusDe, votacoesDa } from "@/lib/projetos";
import { resumoDe } from "@/lib/resumos";

export const metadata: Metadata = {
  title: "Projetos",
  description: "PECs, projetos de lei e orçamento votados no Congresso, com quem apoiou e quem se opôs.",
};

export default function Projetos() {
  const { proposicoes, coletadoEm } = carregarProjetos();
  const itens: ItemProjeto[] = proposicoes.map((p) => {
    const votacoes = votacoesDa(p.chave);
    return {
      slug: slugProposicao(p.chave),
      rotulo: rotulo(p),
      ementa: p.ementa,
      resumo: resumoDe(p)?.em_uma_frase ?? null,
      categoria: p.categoria,
      status: statusDe(p),
      situacao: p.situacao,
      ultimaVotacao: votacoes[0]?.data ?? null,
      casas: [...new Set(votacoes.map((v) => v.casa))],
    };
  });
  itens.sort((a, b) => (b.ultimaVotacao ?? "").localeCompare(a.ultimaVotacao ?? ""));

  return (
    <>
      <p className="rotulo">Projetos</p>
      <h1>O que o Congresso votou</h1>
      <p className="lede">
        Propostas que passaram por votação nominal no Plenário da Câmara ou do Senado desde fevereiro
        de 2023. Em cada uma, você vê um resumo em palavras simples, o texto oficial e como cada
        parlamentar votou.
      </p>
      <ListaProjetos itens={itens} />
      <p className="discreto">
        Fonte: arquivos de votações da Câmara dos Deputados e votações nominais do Senado Federal
        {coletadoEm ? `, coletados em ${formatarDataHora(coletadoEm)}` : ""}. Propostas ainda não
        votadas em Plenário entram numa próxima etapa.
      </p>
    </>
  );
}
